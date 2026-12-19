import { Resend } from "resend";
import { NextRequest, NextResponse } from "next/server";
import { readAvailability } from "@/lib/availability";
import { isParkingChoice, isPlatform, PARKING_CHOICES } from "@/lib/booking-config";
import { writeGuestDetails } from "@/lib/booking-sheet";
import { getNights, getUnit, isDateKey, UNITS, type UnitId } from "@/lib/stay";

export const dynamic = "force-dynamic";
// Give Google enough time to answer (the default limit can be 10 seconds).
export const maxDuration = 60;

// Simple protection against spam: max 5 submissions per 10 minutes per visitor.
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  recent.set(ip, list);
  return list.length > 5;
}

function fail(error: string, status = 400, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

// Guest details form (/book).
// Fills Platform, Check-in, Check-out, No. of pax and Parking? in the suite's table
// (e.g. "Tower B: 930") and adds the guest names + contact number as a note on the
// Guest Name cell. The Guest Name cell text itself is not changed.
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Please send a valid form.");
  }

  // Hidden field that only bots fill in.
  if (typeof body.website === "string" && body.website.trim()) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (tooMany(ip)) return fail("Too many submissions. Please try again in 10 minutes.", 429);

  // ---- validate ------------------------------------------------------
  const unitId = UNITS.some((u) => u.id === body.unitId) ? (body.unitId as UnitId) : null;
  if (!unitId) return fail("Please choose your suite.");
  const unit = getUnit(unitId);

  const guests = Number(body.guests);
  const names = Array.isArray(body.names)
    ? body.names.map((n) => (typeof n === "string" ? n.trim().replace(/\s+/g, " ") : ""))
    : [];
  const parking = body.parking;
  const platform = body.platform;
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const driver = typeof body.driver === "string" ? body.driver.trim().replace(/\s+/g, " ") : "";
  const plate = typeof body.plate === "string" ? body.plate.trim().replace(/\s+/g, " ").toUpperCase() : "";
  const checkIn = body.checkIn;
  const checkOut = body.checkOut;

  if (!Number.isInteger(guests) || guests < 1 || guests > unit.maxGuests) {
    return fail(`${unit.shortName} fits 1 to ${unit.maxGuests} guests.`);
  }
  if (names.length !== guests) return fail("Please enter a name for each guest.");
  const badName = names.findIndex((n) => n.length < 2 || n.length > 80);
  if (badName >= 0) return fail(`Please enter the full name of guest ${badName + 1}.`);
  if (!isPlatform(platform)) return fail("Please tell us where you booked.");
  if (!/^[0-9+()\-\s]{7,20}$/.test(phone) || phone.replace(/\D/g, "").length < 7) {
    return fail("Please enter a valid contact number.");
  }
  if (!isParkingChoice(parking)) return fail("Please choose a parking option.");
  if (parking !== "none") {
    if (driver.length < 2 || driver.length > 80) return fail("Please enter the driver's name.");
    if (plate.length < 2 || plate.length > 20) return fail("Please enter the plate number.");
  }
  if (!isDateKey(checkIn) || !isDateKey(checkOut) || checkOut <= checkIn) {
    return fail("Please choose your check-in and check-out dates.");
  }

  // ---- same availability as the homepage calendar ----------------------
  try {
    const availability = await readAvailability();
    const blocked = new Set(availability.units.find((u) => u.id === unitId)?.blockedDates ?? []);
    if (checkIn < availability.today || checkOut > availability.maxDate) {
      return fail("Please choose dates within the calendar.", 409, { refresh: true });
    }
    if (getNights(checkIn, checkOut).some((night) => blocked.has(night))) {
      return fail("Some of those dates are not available. Please choose other dates.", 409, { refresh: true });
    }
  } catch (error) {
    console.error("[guest form] availability check failed:", error);
    return fail("We couldn't check the calendar right now. Please try again in a moment.", 503);
  }

  // ---- write to the Google Sheet --------------------------------------
  const parkingChoice = PARKING_CHOICES.find((p) => p.id === parking)!;
  const sent = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" });
  const note = [
    "Guest form",
    ...names.map((n, i) => `Guest ${i + 1}: ${n}`),
    `Contact: ${phone}`,
    ...(parking !== "none" ? [`Parking: ${parkingChoice.label}`, `Driver: ${driver}`, `Plate: ${plate}`] : []),
    `Sent: ${sent}`,
  ].join("\n");

  try {
    const reply = await writeGuestDetails({
      unitId,
      checkIn,
      checkOut,
      guests,
      parking: parkingChoice.sheetValue,
      platform,
      note,
    });

    if (!reply.ok) {
      if (reply.code === "NO_TABLE") {
        return fail(`That month isn't in our records yet for ${unit.shortName}. Please message us.`, 409);
      }
      console.error("[guest form] sheet error:", reply.error);
      return fail("We couldn't save your details right now. Please try again in a moment.", 503);
    }
  } catch (error) {
    console.error("[guest form] sheet write failed:", error);
    return fail("We couldn't save your details right now. Please try again in a moment.", 503);
  }

  // ---- let the owner know (never blocks the guest) --------------------
  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: "Hiraya Suites <onboarding@resend.dev>",
        to: "johnraffaelmangubat@gmail.com",
        subject: `Guest form — ${unit.shortName} (${names[0]})`,
        text: [
          `Suite: ${unit.shortName}`,
          `Booked on: ${platform}`,
          `Check-in: ${checkIn}`,
          `Check-out: ${checkOut}`,
          `No. of pax: ${guests}`,
          `Parking: ${parkingChoice.label}`,
          "",
          note,
          "",
          "Already added to the Google Sheet.",
        ].join("\n"),
      });
    } catch (error) {
      console.error("[guest form] email failed:", error);
    }
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

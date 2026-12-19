import { Resend } from "resend";
import { NextRequest, NextResponse } from "next/server";
import { readAvailability } from "@/lib/availability";
import { isParkingChoice, PARKING_CHOICES } from "@/lib/booking-config";
import { writeSheetBooking } from "@/lib/booking-sheet";
import { getNights, getUnit, isDateKey, todayInManila, UNITS, type UnitId } from "@/lib/stay";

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

// Guest details form (/book): writes Guest Name, Check-in, Check-out,
// No. of pax and Parking? into the suite's table in the Google Sheet,
// and adds what the guest typed as a note on the Guest Name cell.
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
  const name = names[0] ?? ""; // main guest goes in the Guest Name column
  const parking = body.parking;
  const checkIn = body.checkIn;
  const checkOut = body.checkOut;

  if (!Number.isInteger(guests) || guests < 1 || guests > unit.maxGuests) {
    return fail(`${unit.shortName} fits 1 to ${unit.maxGuests} guests.`);
  }
  if (names.length !== guests) return fail("Please enter a name for each guest.");
  const badName = names.findIndex((n) => n.length < 2 || n.length > 80);
  if (badName >= 0) return fail(`Please enter the name of guest ${badName + 1}.`);
  if (!isParkingChoice(parking)) return fail("Please choose a parking option.");
  if (!isDateKey(checkIn) || !isDateKey(checkOut) || checkOut <= checkIn) {
    return fail("Please choose your check-in and check-out dates.");
  }

  const nights = getNights(checkIn, checkOut);

  // ---- quick checks before asking Google -------------------------------
  if (checkIn < todayInManila()) return fail("Please choose dates from today onwards.", 409, { refresh: true });

  // Dates blocked on Airbnb / the website (the sheet is checked by the
  // Apps Script itself, right before it writes — one trip to Google only).
  try {
    const site = await readAvailability();
    const airbnb = new Set(site.units.find((u) => u.id === unitId)?.blockedDates ?? []);
    if (nights.some((night) => airbnb.has(night))) {
      return fail("Some of those dates are already taken. Please check your dates.", 409, { refresh: true });
    }
  } catch (error) {
    // Airbnb calendar unavailable — the sheet check below still protects the dates.
    console.error("[guest form] Airbnb check skipped:", error);
  }

  // ---- write to the Google Sheet --------------------------------------
  const parkingChoice = PARKING_CHOICES.find((p) => p.id === parking)!;
  const sent = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" });
  const note = [
    "Guest form",
    ...names.map((n, i) => `Guest ${i + 1}: ${n}`),
    `Check-in: ${checkIn}`,
    `Check-out: ${checkOut}`,
    `Guests: ${guests}`,
    `Parking: ${parkingChoice.label}`,
    `Sent: ${sent}`,
  ].join("\n");

  try {
    const reply = await writeSheetBooking({
      unitId,
      checkIn,
      checkOut,
      name,
      guests,
      parking: parkingChoice.sheetValue,
      note,
    });

    if (!reply.ok) {
      if (reply.code === "DATES_TAKEN") {
        return fail("Some of those dates are already taken. Please check your dates.", 409, { refresh: true });
      }
      if (reply.code === "NO_TABLE") {
        return fail(`That month isn't in the form yet for ${unit.shortName}. Please message us.`, 409);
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
        subject: `Guest form — ${unit.shortName} (${name})`,
        text: `${note}\n\nAlready added to the Google Sheet.`,
      });
    } catch (error) {
      console.error("[guest form] email failed:", error);
    }
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}

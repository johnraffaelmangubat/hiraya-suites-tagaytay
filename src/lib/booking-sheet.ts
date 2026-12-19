import { BOOKING_UNITS } from "@/lib/booking-config";
import { UNITS, type UnitId } from "@/lib/stay";

// Talks to the same Google Apps Script as the parking sync
// (PARKING_SHEET_WEBHOOK_URL / PARKING_SHEET_SECRET).

type SheetReply = { ok?: boolean; error?: string; code?: string; [key: string]: unknown };

async function callSheet(action: string, data: Record<string, unknown>): Promise<SheetReply> {
  const url = process.env.PARKING_SHEET_WEBHOOK_URL;
  const secret = process.env.PARKING_SHEET_SECRET;

  if (!url || !secret) {
    throw new Error("The Google Sheet connection is not set up (missing PARKING_SHEET_WEBHOOK_URL or PARKING_SHEET_SECRET).");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, action, ...data }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });

  const text = await response.text();

  try {
    return JSON.parse(text) as SheetReply;
  } catch {
    throw new Error(`Unexpected reply from Google: ${text.slice(0, 200)}`);
  }
}

export type SheetUnitAvailability = {
  booked: string[]; // nights already taken (YYYY-MM-DD)
  months: string[]; // months that have a table in the sheet (YYYY-MM)
};

// Short cache so every page visit does not wait for Google.
let cache: { at: number; data: Record<UnitId, SheetUnitAvailability> } | null = null;
const CACHE_MS = 30_000;

export function clearSheetAvailabilityCache() {
  cache = null;
}

export async function readSheetAvailability(): Promise<Record<UnitId, SheetUnitAvailability>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;

  const titles = UNITS.map((unit) => BOOKING_UNITS[unit.id].sheetTitle);
  const reply = await callSheet("unitAvailability", { titles });

  if (!reply.ok) throw new Error(reply.error || "Google Sheet availability failed.");

  const byTitle = (reply.units ?? {}) as Record<string, SheetUnitAvailability>;
  const data = {} as Record<UnitId, SheetUnitAvailability>;

  for (const unit of UNITS) {
    const found = byTitle[BOOKING_UNITS[unit.id].sheetTitle];
    data[unit.id] = {
      booked: Array.isArray(found?.booked) ? found.booked : [],
      months: Array.isArray(found?.months) ? found.months : [],
    };
  }

  cache = { at: Date.now(), data };
  return data;
}

export async function writeSheetBooking(booking: {
  unitId: UnitId;
  checkIn: string;
  checkOut: string;
  name: string;
  guests: number;
  parking: string;
  note: string;
}) {
  const reply = await callSheet("unitBook", {
    booking: {
      title: BOOKING_UNITS[booking.unitId].sheetTitle,
      startDate: booking.checkIn,
      endDate: booking.checkOut,
      name: booking.name,
      pax: booking.guests,
      parking: booking.parking,
      note: booking.note,
    },
  });

  clearSheetAvailabilityCache();
  return reply;
}

// Guest details form: fills Platform, Check-in, Check-out, No. of pax and Parking?
// and adds the guest names as a note on the Guest Name cell.
export async function writeGuestDetails(details: {
  unitId: UnitId;
  checkIn: string;
  checkOut: string;
  guests: number;
  parking: string;
  platform: string;
  note: string;
}) {
  return callSheet("unitDetails", {
    details: {
      title: BOOKING_UNITS[details.unitId].sheetTitle,
      startDate: details.checkIn,
      endDate: details.checkOut,
      pax: details.guests,
      parking: details.parking,
      platform: details.platform,
      note: details.note,
    },
  });
}

import { PARKING_LOCATIONS } from "@/lib/parking-config";

// Sends parking reservation changes to the Google Sheet through the
// Apps Script web app. If the two env vars are missing, nothing happens.
// A failure here never blocks saving on the website — it is only logged.
//
//   PARKING_SHEET_WEBHOOK_URL = the Apps Script "Web app" URL (ends in /exec)
//   PARKING_SHEET_SECRET      = the same secret written in the Apps Script

type ReservationRow = {
  id: string;
  parking_id?: string;
  driver_name?: string | null;
  plate_number?: string | null;
  tower_unit?: string | null;
  booked_by?: string | null;
  booking_platform?: string | null;
  vehicle_type?: string | null;
  quantity?: number | string | null;
  start_date?: string | Date | null;
  end_date?: string | Date | null;
  status?: string | null;
};

function isoDate(value: string | Date | null | undefined) {
  if (!value) return "";
  if (value instanceof Date) {
    // pg returns DATE columns as local-midnight Date objects.
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value).slice(0, 10);
}

export async function syncParkingSheet(
  action: "upsert" | "cancel",
  row: ReservationRow | null | undefined,
) {
  const url = process.env.PARKING_SHEET_WEBHOOK_URL;
  const secret = process.env.PARKING_SHEET_SECRET;

  if (!url || !secret || !row?.id) return;

  const location = PARKING_LOCATIONS.find((item) => item.id === row.parking_id);

  const payload = {
    secret,
    action,
    reservation: {
      id: row.id,
      slot: location?.slot ?? "",
      startDate: isoDate(row.start_date),
      endDate: isoDate(row.end_date),
      name: (row.booked_by || row.driver_name || "").trim(),
      vehicle: row.vehicle_type === "motorcycle" ? "Motor" : "Car",
      quantity: Number(row.quantity ?? 1),
      plate: (row.plate_number || "").trim(),
      unit: (row.tower_unit || "").trim(),
      platform: (row.booking_platform || "").trim(),
      status: row.status ?? "confirmed",
    },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });

    const text = await response.text();
    let result: { ok?: boolean; error?: string } = {};

    try {
      result = JSON.parse(text);
    } catch {
      result = { ok: false, error: `Unexpected response: ${text.slice(0, 200)}` };
    }

    if (!response.ok || !result.ok) {
      console.error("[parking-sheet] sync failed:", result.error ?? response.status);
    }
  } catch (error) {
    console.error("[parking-sheet] sync error:", error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAdmin } from "@/lib/parking-auth";
import { isParkingId } from "@/lib/parking-config";
import { validDate, validateCapacity, withParkingLock } from "@/lib/parking-data";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await pool.query("SELECT * FROM parking_reservations ORDER BY start_date DESC, created_at DESC");
  return NextResponse.json({ reservations: result.rows });
}
export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await request.json() as Record<string, unknown>;
    const parkingId = b.parkingId; const vehicleType = b.vehicleType; const quantity = Number(b.quantity ?? 1);
    if (!isParkingId(parkingId) || (vehicleType !== "car" && vehicleType !== "motorcycle") || !validDate(b.startDate) || !validDate(b.endDate) || b.endDate <= b.startDate) return NextResponse.json({ error: "Please check the parking location, vehicle type, and date range." }, { status: 400 });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 2 || (vehicleType === "car" && quantity !== 1)) return NextResponse.json({ error: "Enter one car or one/two motorcycles." }, { status: 400 });
    const required = ["driverName", "plateNumber", "towerUnit", "bookedBy", "bookingPlatform"] as const;
    for (const key of required) if (typeof b[key] !== "string" || !b[key].trim()) return NextResponse.json({ error: `Please provide ${key}.` }, { status: 400 });
    const row = await withParkingLock(parkingId, async (client) => {
      await validateCapacity(client, { parkingId, startDate: b.startDate as string, endDate: b.endDate as string, vehicleType, quantity });
      const result = await client.query(`INSERT INTO parking_reservations (parking_id, driver_name, plate_number, tower_unit, booked_by, booking_platform, vehicle_type, quantity, start_date, end_date, status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`, [parkingId, ...required.map((key) => String(b[key]).trim()), vehicleType, quantity, b.startDate, b.endDate, b.status === "pending" ? "pending" : "confirmed", typeof b.notes === "string" ? b.notes : null]);
      return result.rows[0];
    });
    return NextResponse.json({ reservation: row }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save reservation." }, { status: 400 }); }
}
export async function PATCH(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await request.json() as { id?: string; status?: string };
    if (!b.id || !["confirmed", "pending", "cancelled"].includes(b.status ?? "")) return NextResponse.json({ error: "Invalid reservation update." }, { status: 400 });
    const existing = await pool.query("SELECT * FROM parking_reservations WHERE id=$1", [b.id]);
    if (!existing.rowCount) return NextResponse.json({ error: "Reservation not found." }, { status: 404 });
    const current = existing.rows[0] as { parking_id: string; start_date: string; end_date: string; vehicle_type: "car" | "motorcycle"; quantity: number };
    const updated = await withParkingLock(current.parking_id as Parameters<typeof withParkingLock>[0], async (client) => {
      if (b.status !== "cancelled") await validateCapacity(client, { parkingId: current.parking_id as Parameters<typeof withParkingLock>[0], startDate: current.start_date, endDate: current.end_date, vehicleType: current.vehicle_type, quantity: Number(current.quantity), excludeId: b.id });
      const result = await client.query("UPDATE parking_reservations SET status=$2, updated_at=now() WHERE id=$1 RETURNING *", [b.id, b.status]);
      return result.rows[0];
    });
    return NextResponse.json({ reservation: updated });
  } catch { return NextResponse.json({ error: "Could not update reservation." }, { status: 500 }); }
}
export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing reservation ID." }, { status: 400 });
  await pool.query("DELETE FROM parking_reservations WHERE id=$1", [id]);
  return NextResponse.json({ ok: true });
}

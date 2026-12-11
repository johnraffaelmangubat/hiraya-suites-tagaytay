import { pool } from "@/db";
import { PARKING_LOCATIONS, type ParkingId } from "@/lib/parking-config";
import type { PoolClient } from "pg";

export function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
export async function withParkingLock<T>(parkingId: ParkingId, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try { await client.query("BEGIN"); await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [parkingId]); const result = await fn(client); await client.query("COMMIT"); return result; }
  catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
export async function validateCapacity(client: PoolClient, input: { parkingId: ParkingId; startDate: string; endDate: string; vehicleType: "car" | "motorcycle"; quantity: number; excludeId?: string }) {
  const blocks = await client.query("SELECT id FROM parking_blocks WHERE parking_id=$1 AND start_date < $3::date AND end_date > $2::date", [input.parkingId, input.startDate, input.endDate]);
  if (blocks.rowCount) throw new Error("The selected dates overlap a blocked period for this parking slot.");
  const days: string[] = [];
  for (let d = new Date(`${input.startDate}T00:00:00Z`); d < new Date(`${input.endDate}T00:00:00Z`); d.setUTCDate(d.getUTCDate()+1)) days.push(d.toISOString().slice(0,10));
  for (const day of days) {
    let cars = input.vehicleType === "car" ? 1 : 0;
    let motorcycles = input.vehicleType === "motorcycle" ? input.quantity : 0;
    const rows = await client.query("SELECT vehicle_type, quantity FROM parking_reservations WHERE parking_id=$1 AND status <> 'cancelled' AND start_date <= $2::date AND end_date > $2::date AND ($3::uuid IS NULL OR id <> $3::uuid)", [input.parkingId, day, input.excludeId ?? null]);
    for (const row of rows.rows as { vehicle_type: string; quantity: number }[]) {
      if (row.vehicle_type === "car") cars += 1; else motorcycles += Number(row.quantity);
    }
    if (cars > 0 && (cars > 1 || motorcycles > 0)) throw new Error("A car cannot share this parking slot with another vehicle.");
    if (cars > 1 || motorcycles > 2) throw new Error("This parking slot can hold only one car or up to two motorcycles.");
  }
  return PARKING_LOCATIONS.find((location) => location.id === input.parkingId)!;
}

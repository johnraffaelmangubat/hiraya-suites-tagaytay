import { NextResponse } from "next/server";
import { pool } from "@/db";
import { PARKING_LOCATIONS } from "@/lib/parking-config";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function GET() {
  try {
    const result = await pool.query(`SELECT parking_id, day::date AS day, SUM(cars)::int AS cars, SUM(motorcycles)::int AS motorcycles, BOOL_OR(is_blocked) AS is_blocked FROM (
      SELECT parking_id, generate_series(start_date, end_date - 1, interval '1 day')::date AS day,
        CASE WHEN vehicle_type='car' THEN 1 ELSE 0 END AS cars,
        CASE WHEN vehicle_type='motorcycle' THEN quantity ELSE 0 END AS motorcycles, false AS is_blocked
      FROM parking_reservations WHERE status <> 'cancelled'
      UNION ALL
      SELECT parking_id, generate_series(start_date, end_date - 1, interval '1 day')::date AS day, 0 AS cars, 0 AS motorcycles, true AS is_blocked
      FROM parking_blocks
    ) occupancy GROUP BY parking_id, day ORDER BY day`);
    const byLocation = PARKING_LOCATIONS.map((location) => ({
      id: location.id, name: location.name, slot: location.slot,
      dates: (result.rows as { parking_id: string; day: Date | string; cars: number; motorcycles: number; is_blocked: boolean }[])
        .filter((row) => row.parking_id === location.id)
        .map((row) => ({ date: typeof row.day === "string" ? row.day.slice(0,10) : row.day.toISOString().slice(0,10), cars: Number(row.cars), motorcycles: Number(row.motorcycles), blocked: row.is_blocked })),
    }));
    return NextResponse.json({ locations: byLocation, updatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[parking-availability]", error);
    return NextResponse.json({ error: "Parking availability is temporarily unavailable. Please message us to confirm." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

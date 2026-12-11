import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAdmin } from "@/lib/parking-auth";
import { isParkingId } from "@/lib/parking-config";
import { validDate, withParkingLock } from "@/lib/parking-data";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await pool.query("SELECT * FROM parking_blocks ORDER BY start_date DESC");
  return NextResponse.json({ blocks: result.rows });
}
export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await request.json() as { parkingId?: unknown; startDate?: unknown; endDate?: unknown; reason?: unknown };
    if (!isParkingId(b.parkingId) || !validDate(b.startDate) || !validDate(b.endDate) || b.endDate <= b.startDate) return NextResponse.json({ error: "Choose one parking location and a valid date range." }, { status: 400 });
    const row = await withParkingLock(b.parkingId, async (client) => {
      const conflicts = await client.query("SELECT id FROM parking_reservations WHERE parking_id=$1 AND status <> 'cancelled' AND start_date < $3::date AND end_date > $2::date", [b.parkingId, b.startDate, b.endDate]);
      if (conflicts.rowCount) throw new Error("This period already has a reservation. Cancel or move it before blocking these dates.");
      const result = await client.query("INSERT INTO parking_blocks (parking_id,start_date,end_date,reason) VALUES ($1,$2,$3,$4) RETURNING *", [b.parkingId,b.startDate,b.endDate,typeof b.reason === "string" && b.reason.trim() ? b.reason.trim() : "Unavailable"]);
      return result.rows[0];
    });
    return NextResponse.json({ block: row }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not block dates." }, { status: 400 }); }
}
export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id"); if (!id) return NextResponse.json({ error: "Missing block ID." }, { status: 400 });
  await pool.query("DELETE FROM parking_blocks WHERE id=$1", [id]); return NextResponse.json({ ok: true });
}

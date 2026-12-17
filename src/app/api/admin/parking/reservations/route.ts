
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAdmin } from "@/lib/parking-auth";
import { isParkingId } from "@/lib/parking-config";
import { validDate, validateCapacity, withParkingLock } from "@/lib/parking-data";
import { syncParkingSheet } from "@/lib/parking-sheet";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await pool.query(
    "SELECT * FROM parking_reservations ORDER BY start_date DESC, created_at DESC"
  );

  return NextResponse.json({ reservations: result.rows });
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const b = await request.json() as Record<string, unknown>;

    const parkingId = b.parkingId;
    const vehicleType = b.vehicleType;
    const startDate = b.startDate;
    const endDate = b.endDate;
    const bookedBy = b.bookedBy;

    if (
      !isParkingId(parkingId) ||
      (vehicleType !== "car" && vehicleType !== "motorcycle") ||
      !validDate(startDate) ||
      !validDate(endDate) ||
      endDate <= startDate ||
      typeof bookedBy !== "string" ||
      !bookedBy.trim()
    ) {
      return NextResponse.json(
        { error: "Please provide the booker's name, vehicle type, and a valid date range." },
        { status: 400 }
      );
    }

    const row = await withParkingLock(parkingId, async (client) => {
      await validateCapacity(client, {
        parkingId,
        startDate,
        endDate,
        vehicleType,
        quantity: 1,
      });

      const result = await client.query(
        `INSERT INTO parking_reservations
          (parking_id, driver_name, plate_number, tower_unit, booked_by,
           booking_platform, vehicle_type, quantity, start_date, end_date,
           status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          parkingId,
          "",
          "",
          "",
          bookedBy.trim(),
          "",
          vehicleType,
          1,
          startDate,
          endDate,
          "confirmed",
          null,
        ]
      );

      return result.rows[0];
    });

    // Copy the new booking to the Google Sheet.
    await syncParkingSheet("upsert", row);

    return NextResponse.json({ reservation: row }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save reservation." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const b = await request.json() as Record<string, unknown>;

    if (typeof b.id !== "string" || !b.id) {
      return NextResponse.json(
        { error: "Missing reservation ID." },
        { status: 400 }
      );
    }

    // Existing status-only update.
    if (typeof b.status === "string" && !("startDate" in b)) {
      if (!["confirmed", "pending", "cancelled"].includes(b.status)) {
        return NextResponse.json(
          { error: "Invalid reservation status." },
          { status: 400 }
        );
      }

      const existing = await pool.query(
        "SELECT * FROM parking_reservations WHERE id=$1",
        [b.id]
      );

      if (!existing.rowCount) {
        return NextResponse.json(
          { error: "Reservation not found." },
          { status: 404 }
        );
      }

      const current = existing.rows[0] as {
        parking_id: string;
        start_date: string;
        end_date: string;
        vehicle_type: "car" | "motorcycle";
        quantity: number;
      };

      const updated = await withParkingLock(
        current.parking_id as Parameters<typeof withParkingLock>[0],
        async (client) => {
          if (b.status !== "cancelled") {
            await validateCapacity(client, {
              parkingId: current.parking_id as Parameters<typeof withParkingLock>[0],
              startDate: current.start_date,
              endDate: current.end_date,
              vehicleType: current.vehicle_type,
              quantity: Number(current.quantity),
              excludeId: b.id as string,
            });
          }

          const result = await client.query(
            "UPDATE parking_reservations SET status=$2, updated_at=now() WHERE id=$1 RETURNING *",
            [b.id, b.status]
          );

          return result.rows[0];
        }
      );

      // Update the status (or cancellation) in the Google Sheet.
      await syncParkingSheet("upsert", updated);

      return NextResponse.json({ reservation: updated });
    }

    // Edit an existing booking.
    const parkingId = b.parkingId;
    const vehicleType = b.vehicleType;
    const startDate = b.startDate;
    const endDate = b.endDate;
    const bookedBy = b.bookedBy;

    if (
      !isParkingId(parkingId) ||
      (vehicleType !== "car" && vehicleType !== "motorcycle") ||
      !validDate(startDate) ||
      !validDate(endDate) ||
      endDate <= startDate ||
      typeof bookedBy !== "string" ||
      !bookedBy.trim()
    ) {
      return NextResponse.json(
        { error: "Please provide the booker's name, vehicle type, and a valid date range." },
        { status: 400 }
      );
    }

    const existing = await pool.query(
      "SELECT id FROM parking_reservations WHERE id=$1",
      [b.id]
    );

    if (!existing.rowCount) {
      return NextResponse.json(
        { error: "Reservation not found." },
        { status: 404 }
      );
    }

    const updated = await withParkingLock(parkingId, async (client) => {
      await validateCapacity(client, {
        parkingId,
        startDate,
        endDate,
        vehicleType,
        quantity: 1,
        excludeId: b.id as string,
      });

      const result = await client.query(
        `UPDATE parking_reservations
         SET parking_id=$2,
             booked_by=$3,
             vehicle_type=$4,
             quantity=1,
             start_date=$5,
             end_date=$6,
             updated_at=now()
         WHERE id=$1
         RETURNING *`,
        [b.id, parkingId, bookedBy.trim(), vehicleType, startDate, endDate]
      );

      return result.rows[0];
    });

    // Update the edited booking in the Google Sheet.
    await syncParkingSheet("upsert", updated);

    return NextResponse.json({ reservation: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update reservation." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { error: "Missing reservation ID." },
      { status: 400 }
    );
  }

  await pool.query("DELETE FROM parking_reservations WHERE id=$1", [id]);

  // Mark the row as cancelled in the Google Sheet (payment details are kept).
  await syncParkingSheet("cancel", { id });

  return NextResponse.json({ ok: true });
}

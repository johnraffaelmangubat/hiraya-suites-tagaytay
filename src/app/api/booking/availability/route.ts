import { NextResponse } from "next/server";
import { readBookingAvailability } from "@/lib/booking-availability";

export const dynamic = "force-dynamic";
// Give Google enough time to answer (the default limit can be 10 seconds).
export const maxDuration = 60;

// Public: which dates can be booked for each suite (no guest details).
export async function GET() {
  try {
    const availability = await readBookingAvailability();
    return NextResponse.json(availability, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[booking] availability failed:", error);
    return NextResponse.json(
      { error: "We couldn't load the calendar right now. Please try again in a moment." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

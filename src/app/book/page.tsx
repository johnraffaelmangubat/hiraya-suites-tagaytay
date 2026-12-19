import type { Metadata } from "next";
import BookingClient from "./booking-client";

export const metadata: Metadata = {
  title: "Guest details — Hiraya Suites Tagaytay",
  description: "Fill in your booking details for Hiraya Suites Tagaytay.",
};

export default function BookPage() {
  return <BookingClient />;
}

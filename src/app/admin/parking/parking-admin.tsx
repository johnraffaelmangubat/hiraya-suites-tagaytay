"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { PARKING_LOCATIONS } from "@/lib/parking-config";

type Reservation = {
  id: string;
  parking_id: string;
  driver_name: string;
  plate_number: string;
  tower_unit: string;
  booked_by: string;
  booking_platform: string;
  vehicle_type: string;
  quantity: number;
  start_date: string;
  end_date: string;
  status: string;
  notes?: string | null;
};

type Block = {
  id: string;
  parking_id: string;
  start_date: string;
  end_date: string;
  reason: string;
};

type ReservationForm = {
  parkingId: string;
  driverName: string;
  plateNumber: string;
  towerUnit: string;
  bookedBy: string;
  bookingPlatform: string;
  vehicleType: string;
  quantity: string;
  startDate: string;
  endDate: string;
  status: string;
  notes: string;
};

type BlockForm = {
  parkingId: string;
  startDate: string;
  endDate: string;
  reason: string;
};

type ActionMode = "booking" | "block" | null;

const firstParkingId: string = PARKING_LOCATIONS[0]?.id ?? "";
const emptyReservation: ReservationForm = {
  parkingId: firstParkingId,
  driverName: "",
  plateNumber: "",
  towerUnit: "",
  bookedBy: "",
  bookingPlatform: "Direct",
  vehicleType: "car",
  quantity: "1",
  startDate: "",
  endDate: "",
  status: "confirmed",
  notes: "",
};
const emptyBlock: BlockForm = {
  parkingId: firstParkingId,
  startDate: "",
  endDate: "",
  reason: "",
};
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toISO(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function fromISO(value: string) {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(value: string, amount: number) {
  const date = fromISO(value);
  date.setDate(date.getDate() + amount);
  return toISO(date);
}
function prettyDate(value: string) {
  if (!value) return "";
  return fromISO(value).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}
function overlaps(date: string, start: string, end: string) {

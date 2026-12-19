import type { UnitId } from "@/lib/stay";

// Links each suite on the website to its table in the Google Sheet.
// sheetTitle must match the table title in the sheet exactly
// (spaces and punctuation are ignored), e.g. "Tower B: 930".
export const BOOKING_UNITS: Record<
  UnitId,
  { sheetTitle: string; building: string }
> = {
  hiraya: { sheetTitle: "Tower B: 930", building: "SMDC Cool Suites" },
  mayumi: { sheetTitle: "Tower 4: 802", building: "SMDC Wind Residences" },
  tower2: { sheetTitle: "Tower 2: 2346", building: "SMDC Wind Residences" },
};

export const PARKING_CHOICES = [
  { id: "none", label: "No parking", sheetValue: "No" },
  { id: "car", label: "Car", sheetValue: "Car" },
  { id: "motor", label: "Motorcycle", sheetValue: "Motor" },
] as const;

export type ParkingChoice = (typeof PARKING_CHOICES)[number]["id"];

export function isParkingChoice(value: unknown): value is ParkingChoice {
  return PARKING_CHOICES.some((choice) => choice.id === value);
}

// "Where did you book?" — must match the Platform dropdown in the sheet.
export const PLATFORMS = ["AirBnb", "Facebook", "Tiktok", "Viber", "Instagram", "WhatsApp", "Marketplace"] as const;

export type Platform = (typeof PLATFORMS)[number];

export function isPlatform(value: unknown): value is Platform {
  return PLATFORMS.some((p) => p === value);
}

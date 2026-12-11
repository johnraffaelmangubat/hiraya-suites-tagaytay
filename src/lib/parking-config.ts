export const PARKING_LOCATIONS = [
  { id: "tower4-lg26", name: "Parking Tower 4", slot: "LG-26", label: "Tower 4 · LG-26" },
  { id: "towerb-b26", name: "Parking Tower B", slot: "B-26", label: "Tower B · B-26" },
  { id: "tower4-b236", name: "Parking Tower 4", slot: "B2-36", label: "Tower 4 · B2-36" },
] as const;
export type ParkingId = typeof PARKING_LOCATIONS[number]["id"];
export function isParkingId(value: unknown): value is ParkingId {
  return typeof value === "string" && PARKING_LOCATIONS.some((item) => item.id === value);
}

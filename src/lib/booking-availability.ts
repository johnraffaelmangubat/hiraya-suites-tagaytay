import { readAvailability } from "@/lib/availability";
import { readSheetAvailability } from "@/lib/booking-sheet";
import { addDays, todayInManila, UNITS, type UnitId } from "@/lib/stay";

export type BookingUnitAvailability = {
  id: UnitId;
  open: boolean; // false = no table in the sheet for upcoming months
  maxDate: string; // last date that can be picked (check-out)
  blockedDates: string[];
};

function lastDayOfMonth(yearMonth: string) {
  const [y, m] = yearMonth.split("-").map(Number);
  const day = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${yearMonth}-${String(day).padStart(2, "0")}`;
}

function nextMonth(yearMonth: string) {
  const [y, m] = yearMonth.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * Dates a guest cannot pick, per suite:
 *  - nights already filled in the Google Sheet (the main source)
 *  - plus blocked dates the website already knew (Airbnb calendars / manual blocks)
 *  - plus months that have no table in the sheet yet
 */
export async function readBookingAvailability() {
  const today = todayInManila();
  const thisMonth = today.slice(0, 7);
  const sheet = await readSheetAvailability();

  let siteBlocked: Record<string, string[]> = {};
  let globalMax = addDays(today, 365);

  try {
    const site = await readAvailability();
    globalMax = site.maxDate;
    siteBlocked = Object.fromEntries(site.units.map((u) => [u.id, u.blockedDates]));
  } catch (error) {
    // The sheet is the main source; keep going if Airbnb/database is unavailable.
    console.error("[booking] site availability unavailable:", error);
  }

  const units: BookingUnitAvailability[] = UNITS.map((unit) => {
    const months = new Set(sheet[unit.id].months.filter((m) => m >= thisMonth));
    const blocked = new Set<string>([...sheet[unit.id].booked, ...(siteBlocked[unit.id] ?? [])]);

    if (months.size === 0) {
      return { id: unit.id, open: false, maxDate: today, blockedDates: [] };
    }

    const lastMonth = [...months].sort().pop() as string;

    // Block whole months in between that have no table yet.
    for (let m = thisMonth; m <= lastMonth; m = nextMonth(m)) {
      if (months.has(m)) continue;
      for (let d = `${m}-01`; d <= lastDayOfMonth(m); d = addDays(d, 1)) blocked.add(d);
    }

    // The day after the last month can only be a check-out day.
    let maxDate = addDays(lastDayOfMonth(lastMonth), 1);
    if (maxDate > globalMax) maxDate = globalMax;
    blocked.add(maxDate);

    return {
      id: unit.id,
      open: true,
      maxDate,
      blockedDates: [...blocked].filter((d) => d >= today && d <= maxDate).sort(),
    };
  });

  return { today, units };
}

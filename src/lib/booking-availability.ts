import { readAvailability } from "@/lib/availability";
import { readSheetAvailability, type SheetUnitAvailability } from "@/lib/booking-sheet";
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
 * Dates a guest cannot pick, per suite. A date is blocked if it is taken in:
 *  - the Google Sheet (rows with a Guest Name), or
 *  - the Airbnb calendars / dates blocked on the website.
 *
 * If the Google Sheet can't be read, the calendar still loads using the
 * Airbnb calendars only. If Airbnb can't be read, the sheet alone is used.
 * Only if BOTH fail does the calendar show an error.
 */
export async function readBookingAvailability() {
  const today = todayInManila();
  const thisMonth = today.slice(0, 7);

  // 1) Google Sheet
  let sheet: Record<UnitId, SheetUnitAvailability> | null = null;
  try {
    sheet = await readSheetAvailability();
  } catch (error) {
    console.error("[booking] Google Sheet unavailable, using Airbnb only:", error);
  }

  // 2) Airbnb calendars + website blocks
  let siteBlocked: Record<string, string[]> | null = null;
  let globalMax = addDays(today, 365);
  try {
    const site = await readAvailability();
    globalMax = site.maxDate;
    siteBlocked = Object.fromEntries(site.units.map((u) => [u.id, u.blockedDates]));
  } catch (error) {
    console.error("[booking] Airbnb/website calendar unavailable, using the sheet only:", error);
  }

  if (!sheet && !siteBlocked) {
    throw new Error("Neither the Google Sheet nor the Airbnb calendars could be read.");
  }

  const units: BookingUnitAvailability[] = UNITS.map((unit) => {
    const blocked = new Set<string>([
      ...(sheet?.[unit.id].booked ?? []),
      ...(siteBlocked?.[unit.id] ?? []),
    ]);

    // Without the sheet we don't know which months have tables:
    // show the Airbnb calendar for the whole year.
    if (!sheet) {
      return {
        id: unit.id,
        open: true,
        maxDate: globalMax,
        blockedDates: [...blocked].filter((d) => d >= today && d <= globalMax).sort(),
      };
    }

    const months = new Set(sheet[unit.id].months.filter((m) => m >= thisMonth));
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

  return { today, units, sheetOk: Boolean(sheet) };
}

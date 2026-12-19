export type UnitId = "hiraya" | "mayumi" | "tower2";

export type Unit = {
  id: UnitId;
  name: string;
  shortName: string;
  eyebrow: string;
  tagline: string;
  description: string;
  size: string;
  beds: string;
  maxGuests: number;
  weekdayRate: number;
  weekendRate: number;
  holidayRate: number;
  additionalGuestFee: number;
  baseGuests: number;
  minNights: number;
  maxNights: number;
  checkInTime: string;
  checkOutTime: string;
  bestFor: string;
  vibe: string;
  highlights: string[];
  amenities: string[];
  heroImage: string;
  galleryTag: string;
};

export const UNITS: Unit[] = [
  {
    id: "hiraya",
    name: "SMDC Cool Suites Tower B",
    shortName: "Tower B",
    eyebrow: "GARDEN & CITY VIEW",
    tagline: "Roomy, sunlit, made for lingering.",
    description:
      "Our signature one-bedroom suite is the one for slow mornings and easy evenings — a plush queen bed plus a queen sofa bed, a private balcony with garden and city views, and self check-in so you can settle in on your own time. Light cooking is welcome, and everything from a rice cooker to Netflix on the 55inch TV is ready when you are.",
    size: "23.23 sqm",
    beds: "1 Queen Bed + Double Sofa Bed",
    maxGuests: 4,
    weekdayRate: 1999,
    weekendRate: 2299,
    holidayRate: 2599,
    additionalGuestFee: 300,
    baseGuests: 2,
    minNights: 1,
    maxNights: 30,
    checkInTime: "5:00 PM",
    checkOutTime: "3:00 PM",
    bestFor:
      "Couples getaways, small families, friend groups of 3–4, and longer stays.",
    vibe: "Warm, roomy, and a little indulgent.",
    highlights: [
      "9ᵗʰ flr",
      "Private balcony",
      "Separate living area",
      "Queen bed + sofa bed for 2",
    ],
    amenities: [
      "Fast Wi-Fi",
      "Smart TV & Netflix",
      "Equipped kitchen",
      "Air conditioning",
      "Swimming pool access*",
      "Fresh linens & towels",
      "Coffee essentials",
      "Easy self check-in",
      "Hot shower & toiletries",
      "Refrigerator",
      "Dining essentials",
      "Laptop-friendly nook",
      "Hair dryer",
      "24/7 building security",
      "Private balcony",
    ],
    heroImage: "/images/towerb/bedroom.jpg",
    galleryTag: "The signature suite",
  },
  {
    id: "mayumi",
    name: "SMDC Wind Residences Tower 4",
    shortName: "Tower 4",
    eyebrow: "CITY VIEW",
    tagline: "Compact, charming, quietly lovely.",
    description:
      "A soft, quiet studio with a full double bed dressed for comfort, a private balcony with city views, and self check-in so you can arrive on your own schedule. Light cooking is welcome, with a full set of kitchen appliances, Netflix on the 55inch TV, and even karaoke and board games for a proper Tagaytay night in.",
    size: "26.62 sqm",
    beds: "1 Full Double Sized Bed and Pullout Bed",
    maxGuests: 4,
    weekdayRate: 1999,
    weekendRate: 2299,
    holidayRate: 2599,
    additionalGuestFee: 300,
    baseGuests: 2,
    minNights: 1,
    maxNights: 14,
    checkInTime: "4:00 PM",
    checkOutTime: "2:00 PM",
    bestFor:
      "Solo slow-downs, couples, and short, cozy escapes.",
    vibe: "Cozy, curated, and easy to love.",
    highlights: [
      "8ᵗʰ flr",
      "Full Double Sized Bed and Pullout Bed",
      "Bright open-plan layout",
      "Kitchenette for small bites",
    ],
    amenities: [
      "Fast Wi-Fi",
      "Smart TV & Netflix",
      "Kitchenette",
      "Air conditioning",
      "Swimming pool access*",
      "Fresh linens & towels",
      "Coffee essentials",
      "Easy self check-in",
      "Hot shower & toiletries",
      "Compact refrigerator",
      "Dining essentials",
      "Laptop-friendly spot",
      "Hair dryer",
      "24/7 building security",
    ],
    heroImage: "/images/tower4/bedroom.jpg",
    galleryTag: "The cozy studio",
  },
  /* =====================================================================
   * NEW UNIT  -  EDIT THE VALUES BELOW (everything marked "EDIT")
   * ===================================================================== */
  {
    id: "tower2", // EDIT (optional): internal id, max 20 chars, no spaces
    name: "SMDC Wind Residences Tower 2",
    shortName: "Tower 2", // EDIT: short name for tabs and buttons
    eyebrow: "TAAL VIEW", // EDIT: small label above the name
    tagline: "Partial Taal View & City View", // EDIT
    description:
      "Enjoy a cozy escape at our newly renovated 23rd-floor Lower Penthouse in SMDC Wind Residences Tower 2. Featuring a queen-sized bed, partial Taal Lake and city views, PS4, karaoke, and everything you need for a relaxing stay.", // EDIT
    size: "25 sqm", // EDIT
    beds: "1 Queen Bed", // EDIT
    maxGuests: 2, // EDIT
    weekdayRate: 2399, // Mon-Thu nights
    weekendRate: 2699, // Fri-Sun nights
    holidayRate: 2999, // dates listed in HOLIDAY_DATES
    additionalGuestFee: 300, // EDIT
    baseGuests: 2, // EDIT
    minNights: 1, // EDIT
    maxNights: 14, // EDIT
    checkInTime: "4:00 PM", // EDIT
    checkOutTime: "2:00 PM", // EDIT
    bestFor: "Couples, small families, and short cozy escapes.", // EDIT
    vibe: "Cozy, curated, and easy to love.", // EDIT
    highlights: [
      "Partial Taal Lake & city views",
      "23ʳᵈ flr Lower Penthouse",
      "Bright open-plan layout", // EDIT
      "Ideal for 2 guests", // EDIT
    ],
    amenities: [
      "Fast Wi-Fi",
      "Smart TV & Netflix",
      "Kitchenette",
      "Air conditioning",
      "Swimming pool access*",
      "Fresh linens & towels",
      "Coffee essentials",
      "Easy self check-in",
      "Hot shower & toiletries",
      "Refrigerator",
      "Dining essentials",
      "Hair dryer",
      "24/7 building security",
    ], // EDIT
    heroImage: "/images/tower2/bed-one.jpg", // EDIT: replace with "/images/tower2/bedroom.jpg" once you add photos
    galleryTag: "The newest suite", // EDIT
  },
];

export const DEFAULT_UNIT: UnitId = "hiraya";

export const HOLIDAY_DATES = new Set<string>([
  "2026-10-31", 
  "2026-11-01", 
  "2026-11-02", 
  "2026-11-30", 
  "2026-12-19",
  "2026-12-20",
  "2026-12-21",
  "2026-12-22",
  "2026-12-23",
  "2026-12-24",
  "2026-12-25", // Christmas Day
  "2026-12-26",
  "2026-12-27",
  "2026-12-28",
  "2026-12-29",
  "2026-12-30",
  "2026-12-31", // New Year's Eve
  "2027-01-01", // New Year's Day
  "2027-01-02", // New Year's Day
  "2027-01-03", 
  "2027-01-04", 
  "2027-02-06", 
  "2027-02-13", 
  "2027-02-14", 
  "2027-02-25", 
  "2027-03-25", 
  "2027-03-26", 
  "2027-03-27", 
  "2027-03-28", 
  "2027-04-09", 
  "2027-05-01", 
  "2027-06-12", 
  // add more holiday dates here as "YYYY-MM-DD"
]);

export function isHoliday(dateKey: string): boolean {
  return HOLIDAY_DATES.has(dateKey);
}

export function getUnit(unitId: UnitId): Unit {
  return UNITS.find((u) => u.id === unitId) ?? UNITS[0];
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day, 12);
}

export function todayInManila(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(
  key: string,
  days: number
): string {
  const date = fromDateKey(key);

  date.setDate(date.getDate() + days);

  return toDateKey(date);
}

export function isDateKey(
  value: unknown
): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = fromDateKey(value);

  return (
    Number.isFinite(date.getTime()) &&
    toDateKey(date) === value
  );
}

export function getNights(
  checkIn: string,
  checkOut: string
): string[] {
  const nights: string[] = [];

  for (
    let date = checkIn;
    date < checkOut && nights.length <= 366;
    date = addDays(date, 1)
  ) {
    nights.push(date);
  }

  return nights;
}

export function getQuote(
  unitId: UnitId,
  checkIn: string,
  checkOut: string,
  guests: number
) {
  const unit = getUnit(unitId);
  const nights = getNights(checkIn, checkOut);

  const safeGuests = Math.max(
    1,
    Math.min(guests, unit.maxGuests)
  );

  const additionalGuests = Math.max(
    0,
    safeGuests - unit.baseGuests
  );

  const additionalGuestFeePerNight =
    additionalGuests * unit.additionalGuestFee;

  const subtotal = nights.reduce(
    (sum, night) => {
      const day = fromDateKey(night).getDay();

      const nightlyRate = isHoliday(night)
        ? unit.holidayRate
        : day === 0 || day === 5 || day === 6
        ? unit.weekendRate
        : unit.weekdayRate;

      return sum + nightlyRate;
    },
    0
  );

  const additionalGuestTotal =
    additionalGuestFeePerNight * nights.length;

  const total =
    subtotal + additionalGuestTotal;

  return {
    unitId,
    nights: nights.length,
    guests: safeGuests,
    subtotal,
    additionalGuests,
    additionalGuestFeePerNight,
    additionalGuestTotal,
    total,
  };
}

export function formatMoney(
  amount: number
): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(
  key: string,
  long = false
): string {
  return fromDateKey(key).toLocaleDateString(
    "en-US",
    {
      month: long ? "long" : "short",
      day: "numeric",
      ...(long ? { year: "numeric" } : {}),
    }
  );
}

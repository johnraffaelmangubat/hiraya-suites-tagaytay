import type { Metadata } from "next";
import StaycationSite from "@/components/staycation-site";
import { GOOGLE_VERIFICATION, SITE_URL } from "@/lib/site";
import { todayInManila, UNITS } from "@/lib/stay";

export const dynamic = "force-dynamic";

/* What Google shows in search results */
export const metadata: Metadata = {
  title: "Hiraya Suites | Tagaytay Staycation Condo Rentals",
  description:
    "Book a cozy Tagaytay staycation at Hiraya Suites. Three condo suites at SMDC with Netflix, Wi-Fi, kitchen and self check-in. See rates and open dates.",
  alternates: { canonical: `${SITE_URL}/` },
  ...(GOOGLE_VERIFICATION
    ? { verification: { google: GOOGLE_VERIFICATION } }
    : {}),
};

/* Business details in the format Google reads. Rates come from stay.ts. */
const rates = UNITS.flatMap((unit) => [unit.weekdayRate, unit.holidayRate]);

const businessDetails = {
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  name: "Hiraya Suites Tagaytay",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/images/hiraya-logo.svg`,
  image: UNITS.map((unit) => `${SITE_URL}${unit.heroImage}`),
  priceRange: `₱${Math.min(...rates).toLocaleString("en-PH")} - ₱${Math.max(
    ...rates
  ).toLocaleString("en-PH")} per night`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Aguinaldo Highway, Barangay Maharlika West",
    addressLocality: "Tagaytay City",
    addressRegion: "Cavite",
    postalCode: "4120",
    addressCountry: "PH",
  },
  sameAs: [
    "https://www.facebook.com/HirayaSuitesTagaytay",
    "https://www.instagram.com/hirayasuites.tagaytay",
    "https://www.tiktok.com/@hirayasuites.tagaytay",
    "https://www.threads.com/@hirayasuites.tagaytay",
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(businessDetails).replace(/</g, "\\u003c"),
        }}
      />
      <StaycationSite initialToday={todayInManila()} />
    </>
  );
}
import type { Metadata } from "next";
import StaycationSite from "@/components/staycation-site";
import { GOOGLE_VERIFICATION, SITE_URL } from "@/lib/site";
import { todayInManila, UNITS } from "@/lib/stay";

export const dynamic = "force-dynamic";

/* What Google shows in search results */
export const metadata: Metadata = {
  title: "Hiraya Suites | Tagaytay Staycation Condo Rentals",
  description:
    "Book a cozy Tagaytay staycation at Hiraya Suites. Three condo suites at SMDC with Netflix, Wi-Fi, kitchen and self check-in. See rates and open dates.",
  alternates: { canonical: `${SITE_URL}/` },
  ...(GOOGLE_VERIFICATION
    ? { verification: { google: GOOGLE_VERIFICATION } }
    : {}),
};

/* Business details in the format Google reads. Rates come from stay.ts. */
const rates = UNITS.flatMap((unit) => [unit.weekdayRate, unit.holidayRate]);

const businessDetails = {
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  name: "Hiraya Suites Tagaytay",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/images/hiraya-logo.svg`,
  image: UNITS.map((unit) => `${SITE_URL}${unit.heroImage}`),
  priceRange: `₱${Math.min(...rates).toLocaleString("en-PH")} - ₱${Math.max(
    ...rates
  ).toLocaleString("en-PH")} per night`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Aguinaldo Highway, Barangay Maharlika West",
    addressLocality: "Tagaytay City",
    addressRegion: "Cavite",
    postalCode: "4120",
    addressCountry: "PH",
  },
  sameAs: [
    "https://www.facebook.com/HirayaSuitesTagaytay",
    "https://www.instagram.com/hirayasuites.tagaytay",
    "https://www.tiktok.com/@hirayasuites.tagaytay",
    "https://www.threads.com/@hirayasuites.tagaytay",
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(businessDetails).replace(/</g, "\\u003c"),
        }}
      />
      <StaycationSite initialToday={todayInManila()} />
    </>
  );
}

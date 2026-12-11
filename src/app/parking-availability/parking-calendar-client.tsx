
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

type DayInfo = {
  date: string;
  cars: number;
  motorcycles: number;
  blocked: boolean;
};

type LocationInfo = {
  id: string;
  name: string;
  slot: string;
  dates: DayInfo[];
};

type CalendarResponse = {
  locations?: LocationInfo[];
  updatedAt?: string;
  error?: string;
};

const MONTHS = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dayLabel(info?: DayInfo) {
  if (!info) return "Available";
  if (info.blocked) return "Blocked";
  if (info.cars > 0) return "1 Car";
  if (info.motorcycles >= 2) return "2 Motors";
  if (info.motorcycles === 1) return "1 Motor";
  return "Available";
}

function dayStatusClass(info?: DayInfo) {
  if (!info) return "";
  if (info.blocked) return "status-blocked";
  if (info.cars > 0) return "status-car";
  if (info.motorcycles >= 2) return "status-two-motors";
  if (info.motorcycles === 1) return "status-one-motor";
  return "";
}

export default function ParkingCalendarClient() {
  const today = useMemo(() => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const get = (t: string) =>
      parts.find((p) => p.type === t)?.value ?? "2000";

    return {
      year: Number(get("year")),
      month: Number(get("month")) - 1,
      day: Number(get("day")),
    };
  }, []);

  const [month, setMonth] = useState({
    year: today.year,
    month: today.month,
  });

  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [updatedAt, setUpdatedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const r = await fetch("/api/parking-availability", {
        cache: "no-store",
      });

      const data = (await r.json()) as CalendarResponse;

      if (!r.ok) {
        throw new Error(
          data.error || "Could not load parking availability."
        );
      }

      setLocations(data.locations ?? []);
      setUpdatedAt(data.updatedAt ?? "");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not load parking availability."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const first = new Date(
    Date.UTC(month.year, month.month, 1)
  ).getUTCDay();

  const total = new Date(
    Date.UTC(month.year, month.month + 1, 0)
  ).getUTCDate();

  const cells = [
    ...Array.from({ length: first }, (_, i) => ({
      key: `blank-${i}`,
      day: 0,
    })),
    ...Array.from({ length: total }, (_, i) => ({
      key: dateKey(month.year, month.month, i + 1),
      day: i + 1,
    })),
  ];

  while (cells.length % 7) {
    cells.push({
      key: `tail-${cells.length}`,
      day: 0,
    });
  }

  const move = (n: number) =>
    setMonth((c) => {
      const d = new Date(Date.UTC(c.year, c.month + n, 1));

      return {
        year: d.getUTCFullYear(),
        month: d.getUTCMonth(),
      };
    });

  return (
    <main className="parking-page">
      <div className="parking-shell">
        <Link href="/" className="parking-back">
          <ArrowLeft size={16} />
          Hiraya Suites
        </Link>

        <header className="parking-heading">
          <span className="parking-eyebrow">
            PARKING INFORMATION
          </span>
          <h1>Parking Availability</h1>
          <p>
            Check the availability of each parking location before
            your stay in Tagaytay.
          </p>
        </header>

        <div className="parking-month-bar parking-month-global">
          <button
            className="parking-month-button"
            onClick={() => move(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={20} />
          </button>

          <h3>
            {MONTHS[month.month]} {month.year}
          </h3>

          <button
            className="parking-month-button"
            onClick={() => move(1)}
            aria-label="Next month"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="parking-multi-actions">
          <span>
            {loading
              ? "Checking latest availability…"
              : updatedAt
                ? `Last checked ${new Date(updatedAt).toLocaleString(
                    "en-PH",
                    {
                      timeZone: "Asia/Manila",
                      dateStyle: "medium",
                      timeStyle: "short",
                    }
                  )}`
                : "Availability not yet confirmed"}
          </span>

          <button
            className="parking-refresh"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "parking-spin" : ""}
            />
            <span>Refresh</span>
          </button>
        </div>

        {error ? (
          <div className="parking-error" role="alert">
            <p>{error}</p>
            <button
              className="parking-retry"
              onClick={() => void load()}
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="parking-location-list">
            {locations.map((location) => (
              <section
                className="parking-card parking-location-card"
                key={location.id}
              >
                <div className="parking-card-head">
                  <div className="parking-title">
                    <span className="parking-icon">
                      <CalendarDays size={21} />
                    </span>

                    <div>
                      <h2>{location.name}</h2>
                      <p>Parking slot {location.slot}</p>
                    </div>
                  </div>
                </div>

                <div
                  className="parking-calendar-grid"
                  role="grid"
                  aria-label={`${location.name} ${location.slot} ${MONTHS[month.month]} ${month.year}`}
                >
                  {WEEKDAYS.map((d) => (
                    <div
                      className="parking-weekday"
                      key={d}
                      role="columnheader"
                    >
                      {d}
                    </div>
                  ))}

                  {cells.map((cell) => {
                    if (!cell.day) {
                      return (
                        <div
                          className="parking-day parking-empty"
                          key={cell.key}
                        />
                      );
                    }

                    const key = cell.key;

                    const info = location.dates.find(
                      (d) => d.date === key
                    );

                    const past =
                      key <
                      dateKey(today.year, today.month, today.day);

                    const label = dayLabel(info);
                    const statusClass = dayStatusClass(info);

                    const busy =
                      !!info &&
                      (info.blocked ||
                        info.cars > 0 ||
                        info.motorcycles > 0);

                    return (
                      <div
                        key={key}
                        className={[
                          "parking-day",
                          past ? "is-past" : busy ? "is-busy" : "is-free",
                          !past ? statusClass : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        role="gridcell"
                        aria-label={`${key}: ${
                          past ? "Past date" : label
                        }`}
                      >
                        <span>{cell.day}</span>

                        {!past && !loading && (
                          <small>{label}</small>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="parking-legend">
                  <span>
                    <i className="legend-dot legend-free" />
                    Available
                  </span>

                  <span>
                    <i className="legend-dot legend-busy" />
                    Occupied / Blocked
                  </span>

                  <span>
                    <i className="legend-dot legend-past" />
                    Past date
                  </span>
                </div>
              </section>
            ))}
          </div>
        )}

        <div className="parking-note">
          <strong>Please note</strong>
          <p>
            Calendar availability can change. Please message Hiraya
            Suites to confirm parking availability for your exact
            dates before making payment. One parking slot accommodates
            either one car or up to two motorcycles. A car cannot
            share with a motorcycle.
          </p>
        </div>

        <footer className="parking-footer">
          Hiraya Suites Tagaytay
          <span>·</span>
          Your little pause from the everyday
        </footer>
      </div>
    </main>
  );
}

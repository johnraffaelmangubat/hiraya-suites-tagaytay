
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
  return fromISO(value).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function overlaps(date: string, start: string, end: string) {
  // Checkout dates are not occupied.
  return date >= start && date < end;
}

// Parking check-in / checkout times (Manila time, 24-hour).
const CHECK_IN_TIME = "16:00";
const CHECK_OUT_TIME = "15:00";
const CHECK_IN_LABEL = "4:00 PM";
const CHECK_OUT_LABEL = "3:00 PM";

// Current Manila date and time as "YYYY-MM-DDTHH:MM", so it can be
// compared directly with arrival/departure keys.
function manilaNowKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function arrivalKey(startDate: string) {
  return `${startDate.slice(0, 10)}T${CHECK_IN_TIME}`;
}

function departureKey(endDate: string) {
  return `${endDate.slice(0, 10)}T${CHECK_OUT_TIME}`;
}

export default function ParkingAdmin() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);

  const [parkingId, setParkingId] = useState<string>(firstParkingId);

  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );

  const [selectedDate, setSelectedDate] = useState("");
  const [actionMode, setActionMode] = useState<ActionMode>(null);

  // Stores the ID when editing an existing booking.
  const [editingReservationId, setEditingReservationId] = useState<string | null>(null);

  const [reservation, setReservation] = useState<ReservationForm>({
    ...emptyReservation,
  });

  const [block, setBlock] = useState<BlockForm>({ ...emptyBlock });

  const [busy, setBusy] = useState(false);

  // Re-check every minute so the lists switch over at 3 PM and 4 PM.
  const [nowKey, setNowKey] = useState(manilaNowKey);

  useEffect(() => {
    const timer = window.setInterval(() => setNowKey(manilaNowKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const [reservationResponse, blockResponse] = await Promise.all([
        fetch("/api/admin/parking/reservations", { cache: "no-store" }),
        fetch("/api/admin/parking/blocks", { cache: "no-store" }),
      ]);

      if (reservationResponse.status === 401 || blockResponse.status === 401) {
        setAuthenticated(false);
        return;
      }

      const reservationData = await reservationResponse.json();
      const blockData = await blockResponse.json();

      if (!reservationResponse.ok || !blockResponse.ok) {
        throw new Error(
          reservationData.error ||
            blockData.error ||
            "Unable to load parking records.",
        );
      }

      setReservations(reservationData.reservations ?? []);
      setBlocks(blockData.blocks ?? []);
      setAuthenticated(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch((cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load parking records.",
      ),
    );
  }, [load]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/admin/parking/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed.");
      }

      setPassword("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/parking/auth", { method: "DELETE" });
    setAuthenticated(false);
    setReservations([]);
    setBlocks([]);
    setSelectedDate("");
    setActionMode(null);
    setEditingReservationId(null);
  }

  function chooseLocation(value: string) {
    setParkingId(value);
    setSelectedDate("");
    setActionMode(null);
    setEditingReservationId(null);

    setReservation((current) => ({
      ...current,
      parkingId: value,
    }));

    setBlock((current) => ({
      ...current,
      parkingId: value,
    }));
  }

  function chooseDate(value: string) {
    setSelectedDate(value);
    setActionMode(null);
    setEditingReservationId(null);
    setError("");
  }

  function startAction(mode: Exclude<ActionMode, null>) {
    if (!selectedDate) return;

    setActionMode(mode);
    setEditingReservationId(null);

    if (mode === "booking") {
      setReservation({
        ...emptyReservation,
        parkingId,
        startDate: selectedDate,
        endDate: addDays(selectedDate, 1),
      });
    } else {
      setBlock({
        ...emptyBlock,
        parkingId,
        startDate: selectedDate,
        endDate: addDays(selectedDate, 1),
      });
    }

    setError("");
  }

  function editReservation(item: Reservation) {
    setEditingReservationId(item.id);
    setActionMode("booking");

    setReservation({
      ...emptyReservation,
      parkingId: item.parking_id,
      bookedBy: item.booked_by || item.driver_name || "",
      vehicleType: item.vehicle_type || "car",
      quantity: "1",
      startDate: item.start_date.slice(0, 10),
      endDate: item.end_date.slice(0, 10),
    });

    setError("");
  }

  async function saveReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const isEditing = Boolean(editingReservationId);

      const payload = {
        ...(isEditing ? { id: editingReservationId } : {}),
        parkingId: reservation.parkingId,
        bookedBy: reservation.bookedBy.trim(),
        vehicleType: reservation.vehicleType,
        startDate: reservation.startDate,
        endDate: reservation.endDate,
      };

      const response = await fetch("/api/admin/parking/reservations", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not save reservation.");
      }

      setActionMode(null);
      setEditingReservationId(null);
      setSelectedDate("");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save reservation.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/admin/parking/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(block),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not block dates.");
      }

      setActionMode(null);
      setSelectedDate("");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not block dates.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeRecord(url: string) {
    if (!window.confirm("Are you sure you want to delete this record?")) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch(url, { method: "DELETE" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Delete failed.");
      }

      setSelectedDate("");
      setActionMode(null);
      setEditingReservationId(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/admin/parking/reservations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update reservation.");
      }

      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update reservation.",
      );
    } finally {
      setBusy(false);
    }
  }

  const currentReservations = useMemo(
    () =>
      reservations.filter(
        (item) =>
          item.parking_id === parkingId && item.status !== "cancelled",
      ),
    [reservations, parkingId],
  );

  const currentBlocks = useMemo(
    () => blocks.filter((item) => item.parking_id === parkingId),
    [blocks, parkingId],
  );

  const calendarDays = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    return [
      ...Array.from({ length: firstDay }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) =>
        toISO(new Date(year, monthIndex, index + 1)),
      ),
    ];
  }, [month]);

  const monthStats = useMemo(() => {
    let reserved = 0;
    let blocked = 0;
    let available = 0;

    for (const date of calendarDays) {
      if (!date || date < toISO(new Date())) continue;

      const isBlocked = currentBlocks.some((item) =>
        overlaps(date, item.start_date, item.end_date),
      );

      const isReserved = currentReservations.some((item) =>
        overlaps(date, item.start_date, item.end_date),
      );

      if (isBlocked) blocked += 1;
      else if (isReserved) reserved += 1;
      else available += 1;
    }

    return { available, reserved, blocked };
  }, [calendarDays, currentBlocks, currentReservations]);

  const selectedReservations = selectedDate
    ? currentReservations.filter((item) =>
        overlaps(selectedDate, item.start_date, item.end_date),
      )
    : [];

  const selectedBlocks = selectedDate
    ? currentBlocks.filter((item) =>
        overlaps(selectedDate, item.start_date, item.end_date),
      )
    : [];

  // Vehicles physically in the slot right now (Manila time).
  // A stay runs from check-in day 4:00 PM to checkout day 3:00 PM,
  // so before 3 PM the car that arrived yesterday is still parked,
  // and today's arrival only counts from 4 PM.
  const currentlyParked = useMemo(() => {
    return currentReservations
      .filter(
        (item) =>
          arrivalKey(item.start_date) <= nowKey &&
          nowKey < departureKey(item.end_date),
      )
      .sort((a, b) => a.end_date.localeCompare(b.end_date));
  }, [currentReservations, nowKey]);

  // Reservations that have not arrived yet (before their 4 PM check-in).
  const upcoming = useMemo(() => {
    return currentReservations
      .filter((item) => arrivalKey(item.start_date) > nowKey)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 6);
  }, [currentReservations, nowKey]);

  const monthLabel = month.toLocaleDateString("en-PH", {
    month: "long",
    year: "numeric",
  });

  if (!authenticated) {
    return (
      <main className="pa-page">
        <section className="pa-login">
          <p className="pa-eyebrow">HIRAYA SUITES · PRIVATE AREA</p>
          <h1>Parking Admin</h1>
          <p>Sign in to manage parking reservations and blocked dates.</p>

          <form onSubmit={login}>
            <label className="pa-field">
              Admin password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>

            <button className="pa-primary" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {error && <p className="pa-error">{error}</p>}

          <a href="/parking-availability">← Public parking calendar</a>
        </section>
      </main>
    );
  }

  return (
    <main className="pa-page">
      <div className="pa-wrap pa-calendar-dashboard">
        <header className="pa-header">
          <div>
            <p className="pa-eyebrow">HIRAYA SUITES · PRIVATE AREA</p>
            <h1>Parking Management</h1>
            <p>Check availability and manage parking dates in one place.</p>
          </div>

          <div className="pa-header-actions">
            <button
              className="pa-secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              {loading ? "Refreshing…" : "↻ Refresh"}
            </button>

            <button className="pa-secondary" onClick={() => void logout()}>
              Log out
            </button>
          </div>
        </header>

        {error && (
          <p className="pa-error" role="alert">
            {error}
          </p>
        )}

        <section className="pa-panel pa-calendar-panel">
          <div className="pa-location-bar">
            <label className="pa-location-select">
              Parking location
              <select
                value={parkingId}
                onChange={(event) => chooseLocation(event.target.value)}
              >
                {PARKING_LOCATIONS.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.label}
                  </option>
                ))}
              </select>
            </label>

            <p className="pa-calendar-hint">
              Select any date to book it or mark it unavailable.
            </p>
          </div>

          <div className="pa-stats">
            <div className="pa-stat pa-stat-free">
              <strong>{monthStats.available}</strong>
              <span>Available days</span>
            </div>

            <div className="pa-stat pa-stat-booked">
              <strong>{monthStats.reserved}</strong>
              <span>Days with bookings</span>
            </div>

            <div className="pa-stat pa-stat-blocked">
              <strong>{monthStats.blocked}</strong>
              <span>Blocked days</span>
            </div>
          </div>

          <div className="pa-calendar-toolbar">
            <div>
              <h2>{monthLabel}</h2>
              <p>Choose a date to see its details or add an entry.</p>
            </div>

            <div className="pa-calendar-nav">
              <button
                type="button"
                className="pa-icon-button"
                aria-label="Previous month"
                onClick={() =>
                  setMonth(
                    (value) =>
                      new Date(
                        value.getFullYear(),
                        value.getMonth() - 1,
                        1,
                      ),
                  )
                }
              >
                ‹
              </button>

              <button
                type="button"
                className="pa-today-button"
                onClick={() =>
                  setMonth(
                    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
                  )
                }
              >
                Today
              </button>

              <button
                type="button"
                className="pa-icon-button"
                aria-label="Next month"
                onClick={() =>
                  setMonth(
                    (value) =>
                      new Date(
                        value.getFullYear(),
                        value.getMonth() + 1,
                        1,
                      ),
                  )
                }
              >
                ›
              </button>
            </div>
          </div>

          <div className="pa-calendar-grid">
            {WEEKDAYS.map((day) => (
              <div className="pa-weekday" key={day}>
                {day}
              </div>
            ))}

            {calendarDays.map((date, index) => {
              if (!date) {
                return (
                  <div
                    className="pa-calendar-blank"
                    key={`blank-${index}`}
                  />
                );
              }

              const dayReservations = currentReservations.filter((item) =>
                overlaps(date, item.start_date, item.end_date),
              );

              const dayBlocks = currentBlocks.filter((item) =>
                overlaps(date, item.start_date, item.end_date),
              );

              const isBlocked = dayBlocks.length > 0;
              const isReserved = dayReservations.length > 0;

              const hasCar = dayReservations.some(
                (item) => item.vehicle_type === "car",
              );

              const motorcycleCount = dayReservations
                .filter((item) => item.vehicle_type === "motorcycle")
                .reduce(
                  (sum, item) => sum + Number(item.quantity || 1),
                  0,
                );

              const bookingLabel = hasCar
                ? "Car booked"
                : motorcycleCount === 1
                  ? "1/2 motos"
                  : motorcycleCount >= 2
                    ? "2 motos"
                    : "Available";

              const isToday = date === toISO(new Date());
              const isPast = date < toISO(new Date());
              const selected = date === selectedDate;

              const stateClass = isPast
                ? "is-past"
                : isBlocked
                  ? "is-blocked"
                  : isReserved
                    ? hasCar || motorcycleCount >= 2
                      ? "is-reserved"
                      : "is-partial"
                    : "is-available";

              return (
                <button
                  type="button"
                  key={date}
                  className={`pa-calendar-day ${stateClass}${isToday ? " is-today" : ""}${selected ? " is-selected" : ""}`}
                  onClick={() => chooseDate(date)}
                  aria-pressed={selected}
                  aria-label={`${prettyDate(date)}: ${
                    isPast
                      ? "past date"
                      : isBlocked
                        ? "blocked"
                        : isReserved
                          ? bookingLabel
                          : "available"
                  }`}
                >
                  <span className="pa-day-number">
                    {fromISO(date).getDate()}
                  </span>

                  <span className="pa-day-status">
                    {isPast
                      ? "Past"
                      : isBlocked
                        ? "Blocked"
                        : isReserved
                          ? bookingLabel
                          : "Available"}
                  </span>

                  {dayReservations.length + dayBlocks.length > 1 && (
                    <span className="pa-day-count">
                      {dayReservations.length + dayBlocks.length} entries
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pa-calendar-legend">
            <span>
              <i className="pa-dot pa-dot-free" /> Available
            </span>
            <span>
              <i className="pa-dot pa-dot-reserved" /> Car / full motos
            </span>
            <span>
              <i className="pa-dot pa-dot-partial" /> 1 motorcycle booked
            </span>
            <span>
              <i className="pa-dot pa-dot-blocked" /> Blocked
            </span>
            <span>
              <i className="pa-dot pa-dot-past" /> Past
            </span>
            <span>
              <i className="pa-dot pa-dot-today" /> Today
            </span>
          </div>
        </section>

        {selectedDate && (
          <section className="pa-panel pa-selected-panel">
            <div className="pa-selected-heading">
              <div>
                <p className="pa-eyebrow">SELECTED DATE</p>
                <h2>{prettyDate(selectedDate)}</h2>
              </div>

              <button
                type="button"
                className="pa-close-button"
                onClick={() => {
                  setSelectedDate("");
                  setActionMode(null);
                  setEditingReservationId(null);
                }}
              >
                Close
              </button>
            </div>

            {selectedReservations.length === 0 &&
            selectedBlocks.length === 0 ? (
              <div className="pa-date-available">
                <span className="pa-available-check">✓</span>
                <div>
                  <strong>This date is available</strong>
                  <p>
                    No reservation or blocked period is recorded for this
                    parking slot.
                  </p>
                </div>
              </div>
            ) : (
              <div className="pa-selected-records">
                {selectedReservations.map((item) => (
                  <article className="pa-selected-record" key={item.id}>
                    <div>
                      <span className="pa-record-tag is-reserved-tag">
                        Reservation · {item.status}
                      </span>

                      <strong>
                        {item.booked_by || item.driver_name || "Unnamed booking"}
                      </strong>

                      <p>
                        {prettyDate(item.start_date)} –{" "}
                        {prettyDate(item.end_date)}{" "}
                        <small>(checkout date excluded)</small>
                      </p>

                      <p>
                        {item.vehicle_type === "motorcycle"
                          ? "Motorcycle"
                          : "Car"}
                      </p>
                    </div>

                    <div className="pa-record-controls">
                      <button
                        type="button"
                        className="pa-secondary"
                        disabled={busy}
                        onClick={() => editReservation(item)}
                      >
                        Edit
                      </button>

                      <select
                        aria-label={`Status for ${item.booked_by || item.driver_name || "booking"}`}
                        value={item.status}
                        disabled={busy}
                        onChange={(event) =>
                          void updateStatus(item.id, event.target.value)
                        }
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="pending">Pending</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <button
                        type="button"
                        className="pa-danger"
                        disabled={busy}
                        onClick={() =>
                          void removeRecord(
                            `/api/admin/parking/reservations?id=${item.id}`,
                          )
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}

                {selectedBlocks.map((item) => (
                  <article className="pa-selected-record" key={item.id}>
                    <div>
                      <span className="pa-record-tag is-blocked-tag">
                        Blocked period
                      </span>

                      <strong>{item.reason || "Unavailable"}</strong>

                      <p>
                        {prettyDate(item.start_date)} –{" "}
                        {prettyDate(item.end_date)}{" "}
                        <small>(end date excluded)</small>
                      </p>
                    </div>

                    <button
                      type="button"
                      className="pa-danger"
                      disabled={busy}
                      onClick={() =>
                        void removeRecord(
                          `/api/admin/parking/blocks?id=${item.id}`,
                        )
                      }
                    >
                      Remove block
                    </button>
                  </article>
                ))}
              </div>
            )}

            {!actionMode && (
              <div className="pa-quick-actions">
                <button
                  className="pa-primary"
                  onClick={() => startAction("booking")}
                >
                  ＋ Add booking
                </button>

                <button
                  className="pa-secondary"
                  onClick={() => startAction("block")}
                >
                  ⊘ Block dates
                </button>
              </div>
            )}

            {actionMode === "booking" && (
              <div className="pa-action-form-wrap">
                <div className="pa-form-heading">
                  <div>
                    <h3>
                      {editingReservationId
                        ? "Edit parking booking"
                        : "New parking booking"}
                    </h3>
                    <p>
                      {editingReservationId
                        ? "Update the booking details below."
                        : "Just enter who booked, the dates, and the vehicle type."}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="pa-close-button"
                    onClick={() => {
                      setActionMode(null);
                      setEditingReservationId(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>

                <form
                  onSubmit={saveReservation}
                  className="pa-form pa-form-compact"
                >
                  <label className="pa-field">
                    Booked by
                    <input
                      value={reservation.bookedBy}
                      onChange={(event) =>
                        setReservation((value) => ({
                          ...value,
                          bookedBy: event.target.value,
                        }))
                      }
                      placeholder="Enter guest or booking name"
                      required
                    />
                  </label>

                  <label className="pa-field">
                    Start date
                    <input
                      type="date"
                      value={reservation.startDate}
                      onChange={(event) =>
                        setReservation((value) => ({
                          ...value,
                          startDate: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>

                  <label className="pa-field">
                    <div className="pa-form-wrap">End date <small>(checkout, not included)</small></div>
                    <input
                      type="date"
                      min={reservation.startDate || undefined}
                      value={reservation.endDate}
                      onChange={(event) =>
                        setReservation((value) => ({
                          ...value,
                          endDate: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>

                  <label className="pa-field">
                    Vehicle type
                    <select
                      value={reservation.vehicleType}
                      onChange={(event) =>
                        setReservation((value) => ({
                          ...value,
                          vehicleType: event.target.value,
                          quantity: "1",
                        }))
                      }
                    >
                      <option value="car">Car</option>
                      <option value="motorcycle">Motorcycle</option>
                    </select>
                  </label>

                  <div className="pa-form-actions">
                    <button
                      type="submit"
                      className="pa-primary"
                      disabled={busy}
                    >
                      {busy
                        ? "Saving…"
                        : editingReservationId
                          ? "Save changes"
                          : "Add booking"}
                    </button>

                    <button
                      type="button"
                      className="pa-secondary"
                      onClick={() => {
                        setActionMode(null);
                        setEditingReservationId(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {actionMode === "block" && (
              <div className="pa-action-form-wrap">
                <div className="pa-form-heading">
                  <div>
                    <h3>Block parking dates</h3>
                    <p>
                      Use this for maintenance, personal use, or other
                      unavailable periods.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="pa-close-button"
                    onClick={() => setActionMode(null)}
                  >
                    Cancel
                  </button>
                </div>

                <form
                  onSubmit={saveBlock}
                  className="pa-form pa-form-compact pa-block-form"
                >
                  <label className="pa-field">
                    Parking location
                    <select
                      value={block.parkingId}
                      onChange={(event) =>
                        setBlock((value) => ({
                          ...value,
                          parkingId: event.target.value,
                        }))
                      }
                    >
                      {PARKING_LOCATIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="pa-field">
                    Start date
                    <input
                      type="date"
                      value={block.startDate}
                      onChange={(event) =>
                        setBlock((value) => ({
                          ...value,
                          startDate: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>

                  <label className="pa-field">
                    End date <small>(not included)</small>
                    <input
                      type="date"
                      min={block.startDate || undefined}
                      value={block.endDate}
                      onChange={(event) =>
                        setBlock((value) => ({
                          ...value,
                          endDate: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>

                  <label className="pa-field pa-field-wide">
                    Reason
                    <input
                      value={block.reason}
                      onChange={(event) =>
                        setBlock((value) => ({
                          ...value,
                          reason: event.target.value,
                        }))
                      }
                      placeholder="Maintenance, personal use…"
                    />
                  </label>

                  <div className="pa-form-actions">
                    <button
                      type="submit"
                      className="pa-primary"
                      disabled={busy}
                    >
                      {busy ? "Saving…" : "Block selected dates"}
                    </button>

                    <button
                      type="button"
                      className="pa-secondary"
                      onClick={() => setActionMode(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        )}

        <section className="pa-panel pa-upcoming-panel pa-parked-panel">
          <div className="pa-section-title">
            <div>
              <h2>Currently parked</h2>
              <p>
                Vehicles in{" "}
                {PARKING_LOCATIONS.find((item) => item.id === parkingId)
                  ?.label ?? "this parking slot"}{" "}
                right now (check-in {CHECK_IN_LABEL}, checkout{" "}
                {CHECK_OUT_LABEL}).
              </p>
            </div>

            <span className="pa-upcoming-count pa-parked-count">
              {currentlyParked.length}
            </span>
          </div>

          {currentlyParked.length ? (
            <div className="pa-upcoming-list">
              {currentlyParked.map((item) => (
                <button
                  type="button"
                  className="pa-upcoming-item pa-parked-item"
                  key={item.id}
                  onClick={() => {
                    const now = new Date();

                    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));

                    chooseDate(toISO(now));
                  }}
                >
                  <span className="pa-upcoming-date pa-parked-date">
                    <strong>{fromISO(item.start_date).getDate()}</strong>
                    <small>
                      {fromISO(item.start_date).toLocaleDateString("en-PH", {
                        month: "short",
                      })}
                    </small>
                  </span>

                  <span className="pa-upcoming-info">
                    <strong>
                      {item.booked_by || item.driver_name || "Unnamed booking"}
                    </strong>
                    <small>
                      {item.vehicle_type === "motorcycle"
                        ? `Motorcycle${item.quantity > 1 ? ` ×${item.quantity}` : ""}`
                        : "Car"}
                      {item.plate_number ? ` · ${item.plate_number}` : ""}
                    </small>
                  </span>

                  <span className="pa-status-pill is-parked">Parked now</span>

                  <span className="pa-upcoming-range">
                    {prettyDate(item.start_date)}, {CHECK_IN_LABEL} –{" "}
                    {prettyDate(item.end_date)}, {CHECK_OUT_LABEL}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="pa-muted">
              No vehicle is parked in this slot right now.
            </p>
          )}
        </section>

        <section className="pa-panel pa-upcoming-panel">
          <div className="pa-section-title">
            <div>
              <h2>Upcoming reservations</h2>
              <p>
                Next reservations for{" "}
                {PARKING_LOCATIONS.find((item) => item.id === parkingId)
                  ?.label ?? "this parking slot"}
                .
              </p>
            </div>

            <span className="pa-upcoming-count">{upcoming.length}</span>
          </div>

          {upcoming.length ? (
            <div className="pa-upcoming-list">
              {upcoming.map((item) => (
                <button
                  type="button"
                  className="pa-upcoming-item"
                  key={item.id}
                  onClick={() => {
                    const start = fromISO(item.start_date);

                    setMonth(
                      new Date(start.getFullYear(), start.getMonth(), 1),
                    );

                    chooseDate(item.start_date);
                  }}
                >
                  <span className="pa-upcoming-date">
                    <strong>{fromISO(item.start_date).getDate()}</strong>
                    <small>
                      {fromISO(item.start_date).toLocaleDateString("en-PH", {
                        month: "short",
                      })}
                    </small>
                  </span>

                  <span className="pa-upcoming-info">
                    <strong>
                      {item.booked_by || item.driver_name || "Unnamed booking"}
                    </strong>
                    <small>
                      {item.vehicle_type === "motorcycle"
                        ? "Motorcycle"
                        : "Car"}
                    </small>
                  </span>

                  <span
                    className={`pa-status-pill ${
                      item.status === "pending"
                        ? "is-pending"
                        : "is-confirmed"
                    }`}
                  >
                    {item.status}
                  </span>

                  <span className="pa-upcoming-range">
                    {prettyDate(item.start_date)} –{" "}
                    {prettyDate(item.end_date)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="pa-muted">
              No upcoming reservations for this parking location.
            </p>
          )}
        </section>

        <p className="pa-footnote">
          The public calendar only displays availability status. Booking
          details remain private in this admin area. Checkout dates are not
          counted as occupied dates.
        </p>
      </div>
    </main>
  );
}

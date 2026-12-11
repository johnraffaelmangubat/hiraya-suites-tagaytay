
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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

const emptyReservation: ReservationForm = {
  parkingId: PARKING_LOCATIONS[0].id,
  driverName: "",
  plateNumber: "",
  towerUnit: "",
  bookedBy: "",
  bookingPlatform: "",
  vehicleType: "car",
  quantity: "1",
  startDate: "",
  endDate: "",
  status: "confirmed",
  notes: "",
};

const emptyBlock: BlockForm = {
  parkingId: PARKING_LOCATIONS[0].id,
  startDate: "",
  endDate: "",
  reason: "",
};

export default function ParkingAdmin() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);

  const [reservation, setReservation] =
    useState<ReservationForm>(emptyReservation);

  const [block, setBlock] = useState<BlockForm>(emptyBlock);

  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, b] = await Promise.all([
      fetch("/api/admin/parking/reservations", {
        cache: "no-store",
      }),
      fetch("/api/admin/parking/blocks", {
        cache: "no-store",
      }),
    ]);

    if (r.status === 401 || b.status === 401) {
      setAuthenticated(false);
      return;
    }

    const rd = await r.json();
    const bd = await b.json();

    if (!r.ok || !b.ok) {
      throw new Error(
        rd.error || bd.error || "Unable to load parking records."
      );
    }

    setReservations(rd.reservations);
    setBlocks(bd.blocks);
    setAuthenticated(true);
  }, []);

  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [load]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const r = await fetch("/api/admin/parking/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const d = await r.json();

      if (!r.ok) {
        throw new Error(d.error);
      }

      setPassword("");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Login failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/parking/auth", {
      method: "DELETE",
    });

    setAuthenticated(false);
  }

  async function saveReservation(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const r = await fetch("/api/admin/parking/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...reservation,
          quantity: Number(reservation.quantity),
        }),
      });

      const d = await r.json();

      if (!r.ok) {
        throw new Error(d.error);
      }

      setReservation(emptyReservation);
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save reservation."
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveBlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const r = await fetch("/api/admin/parking/blocks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(block),
      });

      const d = await r.json();

      if (!r.ok) {
        throw new Error(d.error);
      }

      setBlock(emptyBlock);
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not block dates."
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(url: string) {
    if (!confirm("Are you sure you want to delete this record?")) {
      return;
    }

    const r = await fetch(url, {
      method: "DELETE",
    });

    const d = await r.json();

    if (!r.ok) {
      setError(d.error || "Delete failed.");
      return;
    }

    await load();
  }

  async function setStatus(id: string, status: string) {
    const r = await fetch("/api/admin/parking/reservations", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id, status }),
    });

    const d = await r.json();

    if (!r.ok) {
      setError(d.error);
      return;
    }

    await load();
  }

  const field = (
    label: string,
    key: keyof ReservationForm,
    type = "text"
  ) => (
    <label className="pa-field">
      {label}
      <input
        type={type}
        value={String(reservation[key])}
        onChange={(e) =>
          setReservation((v) => ({
            ...v,
            [key]: e.target.value,
          }))
        }
        required={key !== "notes"}
      />
    </label>
  );

  if (!authenticated) {
    return (
      <main className="pa-page">
        <section className="pa-login">
          <p className="pa-eyebrow">
            HIRAYA SUITES · PRIVATE AREA
          </p>

          <h1>Parking Admin</h1>

          <p>
            Sign in to manage parking reservations and blocked dates.
          </p>

          <form onSubmit={login}>
            <label className="pa-field">
              Admin password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            <button className="pa-primary" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {error && <p className="pa-error">{error}</p>}

          <a href="/parking-availability">
            ← Public parking calendar
          </a>
        </section>
      </main>
    );
  }

  return (
    <main className="pa-page">
      <div className="pa-wrap">
        <header className="pa-header">
          <div>
            <p className="pa-eyebrow">
              HIRAYA SUITES · PRIVATE AREA
            </p>

            <h1>Parking Dashboard</h1>

            <p>Manage each parking slot independently.</p>
          </div>

          <button
            className="pa-secondary"
            onClick={logout}
          >
            Log out
          </button>
        </header>

        {error && <p className="pa-error">{error}</p>}

        <div className="pa-grid">
          <section className="pa-panel">
            <h2>Add parking reservation</h2>

            <form
              onSubmit={saveReservation}
              className="pa-form"
            >
              <label className="pa-field">
                Parking location

                <select
                  value={reservation.parkingId}
                  onChange={(e) =>
                    setReservation((v) => ({
                      ...v,
                      parkingId: e.target.value,
                    }))
                  }
                >
                  {PARKING_LOCATIONS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>

              {field("Driver name(s)", "driverName")}
              {field("Plate number(s)", "plateNumber")}
              {field("Tower / Unit number", "towerUnit")}
              {field("Booked by", "bookedBy")}
              {field("Booking platform", "bookingPlatform")}

              <label className="pa-field">
                Vehicle type

                <select
                  value={reservation.vehicleType}
                  onChange={(e) =>
                    setReservation((v) => ({
                      ...v,
                      vehicleType: e.target.value,
                      quantity: "1",
                    }))
                  }
                >
                  <option value="car">Car</option>
                  <option value="motorcycle">Motorcycle</option>
                </select>
              </label>

              {reservation.vehicleType === "motorcycle" && (
                <label className="pa-field">
                  Number of motorcycles

                  <select
                    value={reservation.quantity}
                    onChange={(e) =>
                      setReservation((v) => ({
                        ...v,
                        quantity: e.target.value,
                      }))
                    }
                  >
                    <option value="1">1 motorcycle</option>
                    <option value="2">2 motorcycles</option>
                  </select>
                </label>
              )}

              {field("Start date (check-in)", "startDate", "date")}

              {field(
                "End date (check-out, not included)",
                "endDate",
                "date"
              )}

              <label className="pa-field">
                Status

                <select
                  value={reservation.status}
                  onChange={(e) =>
                    setReservation((v) => ({
                      ...v,
                      status: e.target.value,
                    }))
                  }
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                </select>
              </label>

              {field("Notes (admin only)", "notes")}

              <button className="pa-primary" disabled={busy}>
                Save reservation
              </button>
            </form>
          </section>

          <section className="pa-panel">
            <h2>Block dates</h2>

            <p className="pa-help">
              Blocks only the selected parking location. The end
              date is the checkout date and is not included.
            </p>

            <form onSubmit={saveBlock} className="pa-form">
              <label className="pa-field">
                Parking location

                <select
                  value={block.parkingId}
                  onChange={(e) =>
                    setBlock((v) => ({
                      ...v,
                      parkingId: e.target.value,
                    }))
                  }
                >
                  {PARKING_LOCATIONS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="pa-field">
                Start date

                <input
                  type="date"
                  value={block.startDate}
                  onChange={(e) =>
                    setBlock((v) => ({
                      ...v,
                      startDate: e.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="pa-field">
                End date (exclusive)

                <input
                  type="date"
                  value={block.endDate}
                  onChange={(e) =>
                    setBlock((v) => ({
                      ...v,
                      endDate: e.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="pa-field">
                Reason

                <input
                  value={block.reason}
                  onChange={(e) =>
                    setBlock((v) => ({
                      ...v,
                      reason: e.target.value,
                    }))
                  }
                  placeholder="Maintenance, personal use…"
                />
              </label>

              <button className="pa-primary" disabled={busy}>
                Block selected dates
              </button>
            </form>

            <h3 className="pa-subheading">
              Blocked periods
            </h3>

            <div className="pa-records">
              {blocks.map((x) => (
                <article className="pa-record" key={x.id}>
                  <div>
                    <strong>
                      {PARKING_LOCATIONS.find(
                        (p) => p.id === x.parking_id
                      )?.label ?? x.parking_id}
                    </strong>

                    <span>
                      {x.start_date} to {x.end_date} · {x.reason}
                    </span>
                  </div>

                  <button
                    className="pa-danger"
                    onClick={() =>
                      void remove(
                        `/api/admin/parking/blocks?id=${x.id}`
                      )
                    }
                  >
                    Remove
                  </button>
                </article>
              ))}

              {!blocks.length && (
                <p className="pa-muted">
                  No blocked periods.
                </p>
              )}
            </div>
          </section>
        </div>

        <section className="pa-panel pa-table-panel">
          <div className="pa-section-title">
            <h2>Parking reservations</h2>

            <button
              className="pa-secondary"
              onClick={() => void load()}
            >
              Refresh
            </button>
          </div>

          <div className="pa-records">
            {reservations.map((x) => (
              <article
                className="pa-reservation"
                key={x.id}
              >
                <div className="pa-res-main">
                  <strong>
                    {PARKING_LOCATIONS.find(
                      (p) => p.id === x.parking_id
                    )?.label ?? x.parking_id}
                    {" · "}
                    {x.driver_name}
                  </strong>

                  <span>
                    {x.start_date} → {x.end_date} (checkout excluded)
                    {" · "}
                    {x.vehicle_type === "car"
                      ? "1 car"
                      : `${x.quantity} motorcycle(s)`}
                  </span>

                  <span>
                    Plate: {x.plate_number} · {x.tower_unit}
                  </span>

                  <span>
                    Booked by: {x.booked_by} · Platform: {x.booking_platform}
                  </span>

                  {x.notes && (
                    <span>Notes: {x.notes}</span>
                  )}

                  <span>Status: {x.status}</span>
                </div>

                <div className="pa-record-actions">
                  <select
                    aria-label="Reservation status"
                    value={x.status}
                    onChange={(e) =>
                      void setStatus(x.id, e.target.value)
                    }
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <button
                    className="pa-danger"
                    onClick={() =>
                      void remove(
                        `/api/admin/parking/reservations?id=${x.id}`
                      )
                    }
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}

            {!reservations.length && (
              <p className="pa-muted">
                No parking reservations yet.
              </p>
            )}
          </div>
        </section>

        <p className="pa-footnote">
          Public calendar hides all personal and booking details.
          Only occupancy status is shown.
        </p>
      </div>
    </main>
  );
}

"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Ban, Bike, Car, CheckCircle2, Loader2, Minus, Moon, Plus, RefreshCw } from "lucide-react";
import Calendar, { type DateRange } from "@/components/calendar";
import { PARKING_CHOICES, PLATFORMS, type ParkingChoice, type Platform } from "@/lib/booking-config";
import { formatDate, getNights, getUnit, UNITS, type UnitId } from "@/lib/stay";
import styles from "./book.module.css";

// Same data as the homepage availability calendar (/api/availability).
type UnitAvailability = { id: UnitId; blockedDates: string[] };
type Availability = { today: string; maxDate: string; units: UnitAvailability[] };

const PARKING_ICONS = { none: Ban, car: Car, motor: Bike } as const;

async function fetchAvailability(): Promise<Availability> {
  const response = await fetch("/api/availability", { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not load the calendar.");
  return data as Availability;
}

export default function BookingClient() {
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [unitId, setUnitId] = useState<UnitId | null>(null);
  const [range, setRange] = useState<DateRange>({ start: "", end: "" });
  const [names, setNames] = useState<string[]>(["", ""]);
  const [guests, setGuests] = useState(2);
  const [parking, setParking] = useState<ParkingChoice>("none");
  const [platform, setPlatform] = useState<Platform | "">("");
  const [phone, setPhone] = useState("");
  const [driver, setDriver] = useState("");
  const [plate, setPlate] = useState("");
  const [website, setWebsite] = useState(""); // hidden spam trap

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const applyResult = useCallback((promise: Promise<Availability>) => {
    return promise
      .then((data) => setAvailability(data))
      .catch((e: unknown) => setLoadError(e instanceof Error ? e.message : "Could not load the calendar."))
      .finally(() => setLoading(false));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    await applyResult(fetchAvailability());
  }, [applyResult]);

  useEffect(() => {
    void applyResult(fetchAvailability());
  }, [applyResult]);

  const unit = unitId ? getUnit(unitId) : null;
  const unitAvailability = availability?.units.find((u) => u.id === unitId) ?? null;
  const blocked = useMemo(() => new Set(unitAvailability?.blockedDates ?? []), [unitAvailability]);
  const nights = range.start && range.end ? getNights(range.start, range.end).length : 0;
  const needsVehicle = parking !== "none";

  function chooseUnit(id: UnitId) {
    if (id !== unitId) {
      setRange({ start: "", end: "" });
      changeGuests(Math.min(guests, getUnit(id).maxGuests));
    }
    setUnitId(id);
    setError("");
  }

  // One name box per guest.
  function changeGuests(count: number) {
    setGuests(count);
    setNames((list) => Array.from({ length: count }, (_, i) => list[i] ?? ""));
  }

  function setNameAt(index: number, value: string) {
    setNames((list) => list.map((n, i) => (i === index ? value : n)));
  }

  function selectDate(key: string) {
    setError("");
    if (!range.start || range.end || key <= range.start) {
      if (!blocked.has(key)) setRange({ start: key, end: "" });
      return;
    }
    if (getNights(range.start, key).some((night) => blocked.has(night))) {
      setError("Some nights in between are already taken. Please choose other dates.");
      return;
    }
    setRange({ start: range.start, end: key });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!platform) return setError("Please tell us where you booked.");
    if (!unit) return setError("Please choose your suite.");
    if (!range.end) return setError("Please choose your check-in and check-out dates.");
    const empty = names.findIndex((n) => n.trim().length < 2);
    if (empty >= 0) return setError(`Please enter the name of guest ${empty + 1}.`);
    if (!/^[0-9+()\-\s]{7,20}$/.test(phone.trim()) || phone.replace(/\D/g, "").length < 7) {
      return setError("Please enter a valid contact number.");
    }
    if (needsVehicle && driver.trim().length < 2) return setError("Please enter the driver's name.");
    if (needsVehicle && plate.trim().length < 2) return setError("Please enter the plate number.");

    setSending(true);
    try {
      const response = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: unit.id, checkIn: range.start, checkOut: range.end, names, phone, guests, parking, platform, website,
          driver: needsVehicle ? driver : "", plate: needsVehicle ? plate : "",
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          data.error ||
            `Something went wrong (error ${response.status}). Please message us before sending again, in case it was already saved.`,
        );
        if (data.refresh) {
          setRange({ start: "", end: "" });
          await load();
        }
        return;
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("We couldn't reach the server. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  // ---- thank-you screen ----------------------------------------------
  if (done && unit) {
    return (
      <main className={styles.page}>
        <section className={styles.successCard} aria-live="polite">
          <div className={styles.successIcon}><CheckCircle2 size={30} /></div>
          <h1 className={styles.successTitle}>Thank you, {names[0].trim().split(" ")[0]}!</h1>
          <p className={styles.successText}>Your details have been saved. See you soon!</p>
          <dl className={styles.successList}>
            <div><dt>Booked on</dt><dd>{platform}</dd></div>
            <div><dt>Suite</dt><dd>{unit.shortName}</dd></div>
            <div><dt>Check-in</dt><dd>{formatDate(range.start, true)}</dd></div>
            <div><dt>Check-out</dt><dd>{formatDate(range.end, true)}</dd></div>
            <div><dt>Guests</dt><dd>{names.map((n) => n.trim()).join(", ")}</dd></div>
            <div><dt>Contact number</dt><dd>{phone}</dd></div>
            <div><dt>Parking</dt><dd>{PARKING_CHOICES.find((p) => p.id === parking)?.label}</dd></div>
            {needsVehicle && <div><dt>Driver</dt><dd>{driver.trim()}</dd></div>}
            {needsVehicle && <div><dt>Plate number</dt><dd>{plate.trim().toUpperCase()}</dd></div>}
          </dl>
        </section>
      </main>
    );
  }

  // ---- form ----------------------------------------------------------
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>HIRAYA SUITES</p>
        <h1>Guest details</h1>
        <p>Please fill in your booking details below.</p>
      </section>

      <form className={styles.form} onSubmit={submit} noValidate>
        {/* Platform */}
        <section className={styles.step}>
          <h2>1. Where did you book?</h2>
          <label className={styles.field}>
            <select
              value={platform}
              onChange={(e) => { setPlatform(e.target.value as Platform | ""); setError(""); }}
              aria-label="Where did you book"
            >
              <option value="" disabled>Choose one…</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
        </section>

        {/* Suite */}
        <section className={styles.step}>
          <h2>2. Which suite did you book?</h2>
          <div className={styles.choices} role="radiogroup" aria-label="Suite">
            {UNITS.map((u) => (
              <button
                type="button"
                role="radio"
                aria-checked={unitId === u.id}
                key={u.id}
                onClick={() => chooseUnit(u.id)}
                className={`${styles.choice} ${unitId === u.id ? styles.choiceSelected : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.heroImage} alt="" className={styles.suiteImage} />
                <strong className={styles.suiteName}>{u.shortName}</strong>
                <small>{u.name.replace(u.shortName, "").trim()}</small>
              </button>
            ))}
          </div>
        </section>

        {/* Dates */}
        <section className={`${styles.step} ${!unit ? styles.stepLocked : ""}`}>
          <h2>3. Your check-in and check-out dates</h2>
          {unit && <p className={styles.help}>Tap your check-in date, then your check-out date. Greyed-out dates are not available.</p>}
          {!unit ? (
            <p className={styles.note}>Choose your suite first.</p>
          ) : loadError ? (
            <div className={styles.alert} role="alert">
              <AlertCircle size={18} />
              <span>{loadError}</span>
              <button type="button" onClick={() => void load()} className={styles.alertButton}><RefreshCw size={14} /> Try again</button>
            </div>
          ) : availability && unitAvailability ? (
            <>
              <div className="calendar-panel">
                <Calendar
                  unit={unit}
                  today={availability.today}
                  maxDate={availability.maxDate}
                  blocked={blocked}
                  range={range}
                  onSelect={selectDate}
                  onClear={() => setRange({ start: "", end: "" })}
                  loading={loading}
                />
              </div>
              {range.end && (
                <div className={styles.datePill}>
                  <Moon size={15} />
                  <span><strong>{formatDate(range.start)}</strong> to <strong>{formatDate(range.end)}</strong> · {nights} night{nights > 1 ? "s" : ""}</span>
                </div>
              )}
            </>
          ) : (
            <div className={styles.loadingBox}><Loader2 className={styles.spin} size={20} /> Loading dates…</div>
          )}
        </section>

        {/* Details */}
        <section className={styles.step}>
          <div>
            <div className={styles.field}>
              <span>4. Number of guests</span>
              <div className={styles.stepper}>
                <button type="button" aria-label="Fewer guests" onClick={() => changeGuests(Math.max(1, guests - 1))} disabled={guests <= 1}><Minus size={16} /></button>
                <output aria-live="polite">{guests}</output>
                <button type="button" aria-label="More guests" onClick={() => changeGuests(Math.min(unit?.maxGuests ?? 4, guests + 1))} disabled={guests >= (unit?.maxGuests ?? 4)}><Plus size={16} /></button>
              </div>
            </div>

            <div className={styles.field}>
              <span>5. Guest names <em>(one per guest)</em></span>
              {names.map((value, i) => (
                <input
                  key={i}
                  value={value}
                  onChange={(e) => setNameAt(i, e.target.value)}
                  autoComplete={i === 0 ? "name" : "off"}
                  placeholder={i === 0 ? "Guest 1 (main guest) — full name" : `Guest ${i + 1} — full name`}
                  aria-label={`Guest ${i + 1} name`}
                  maxLength={80}
                />
              ))}
            </div>

            <label className={styles.field}>
              <span>6. Contact number</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0917 123 4567"
                maxLength={20}
                required
              />
            </label>

            <div className={styles.field}>
              <span>7. Parking</span>
              <div className={styles.choices} role="radiogroup" aria-label="Parking">
                {PARKING_CHOICES.map((choice) => {
                  const Icon = PARKING_ICONS[choice.id];
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={parking === choice.id}
                      key={choice.id}
                      onClick={() => setParking(choice.id)}
                      className={`${styles.choice} ${parking === choice.id ? styles.choiceSelected : ""}`}
                    >
                      <Icon size={20} />
                      {choice.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {needsVehicle && (
              <>
                <label className={styles.field}>
                  <span>Driver&apos;s name</span>
                  <input
                    value={driver}
                    onChange={(e) => setDriver(e.target.value)}
                    autoComplete="off"
                    placeholder="Full name of the driver"
                    maxLength={80}
                    required
                  />
                </label>

                <label className={styles.field}>
                  <span>Plate number</span>
                  <input
                    value={plate}
                    onChange={(e) => setPlate(e.target.value.toUpperCase())}
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder="ABC 1234"
                    maxLength={20}
                    required
                  />
                </label>
              </>
            )}

            {/* spam trap: hidden from people */}
            <label className={styles.trap} aria-hidden="true">
              Website
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>

          {error && (
            <div className={styles.alert} role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className={styles.submit} disabled={sending}>
            {sending ? (<><Loader2 className={styles.spin} size={18} /> Saving…</>) : "Submit"}
          </button>
        </section>
      </form>
    </main>
  );
}

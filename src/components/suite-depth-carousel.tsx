"use client";

/* =====================================================================
 * CHOOSE YOUR SUITE - depth carousel
 *
 * The suite photos sit on a turning ring: the front one is sharp and
 * large, the others sit further back in a light Tagaytay mist.
 * The details of the front suite are shown underneath.
 *
 * All names, photos, rates and text still come from src/lib/stay.ts.
 * Add a unit there and it appears here by itself.
 * ===================================================================== */

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Scan,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  addDays,
  formatDate,
  formatMoney,
  getNights,
  UNITS,
  type Unit,
  type UnitId,
} from "@/lib/stay";
import styles from "./suite-depth-carousel.module.css";

type SuiteDepthCarouselProps = {
  selectedUnit: UnitId;
  onChoose: (id: UnitId) => void;
  amenities: Record<UnitId, { icon: LucideIcon; label: string }[]>;
  availability: {
    today: string;
    maxDate: string;
    units: { id: string; blockedDates: string[] }[];
  };
  loading: boolean;
  availabilityError: string;
};

const COUNT = UNITS.length;

/* Pixels the finger or mouse must move before it counts as a swipe */
const DRAG_THRESHOLD = 6;

/* Keeps an index inside 0..COUNT-1, also for negative numbers */
function wrapIndex(value: number) {
  return ((value % COUNT) + COUNT) % COUNT;
}

/* Where a card sits on the ring. `position` is the card number at the front
 * and may be in between two cards while the ring is turning. */
function cardStyle(index: number, position: number) {
  const angle = ((index - position) / COUNT) * Math.PI * 2;
  const side = Math.sin(angle);
  const depth = (1 - Math.cos(angle)) / 2; // 0 = front, 1 = very back

  return {
    "--side": side.toFixed(4),
    "--depth": depth.toFixed(4),
    zIndex: Math.round((1 - depth) * 100),
  } as CSSProperties;
}

/* How full each part of the progress bar is (0 to 1). It fills up suite by
 * suite and empties again when the ring goes from the last to the first. */
function barFill(index: number, position: number) {
  const current = wrapIndex(position);
  const last = COUNT - 1;

  if (current > last) return index === 0 ? 1 : 1 - (current - last);

  return Math.max(0, Math.min(1, current - index + 1));
}

/* First date with enough free nights in a row for this suite */
function findNextAvailable(
  suite: Unit,
  availability: SuiteDepthCarouselProps["availability"]
) {
  const blocked = new Set(
    availability.units.find((u) => u.id === suite.id)?.blockedDates ?? []
  );

  let cursor = availability.today;

  while (cursor <= availability.maxDate) {
    const checkout = addDays(cursor, suite.minNights);

    if (checkout > availability.maxDate) break;

    const nights = getNights(cursor, checkout);

    if (
      nights.length >= suite.minNights &&
      nights.length <= suite.maxNights &&
      nights.every((night) => !blocked.has(night))
    ) {
      return cursor;
    }

    cursor = addDays(cursor, 1);
  }

  return "";
}

export default function SuiteDepthCarousel({
  selectedUnit,
  onChoose,
  amenities,
  availability,
  loading,
  availabilityError,
}: SuiteDepthCarouselProps) {
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const position = useRef(0);
  const target = useRef(0);
  const velocity = useRef(0); // cards per second
  const frame = useRef(0);

  const drag = useRef({
    pointerId: -1,
    startX: 0,
    startPosition: 0,
    stepWidth: 1,
    moved: false,
    lastX: 0,
    lastTime: 0,
  });

  /* Moves the cards without re-rendering React on every frame */
  const paint = useCallback(() => {
    cardRefs.current.forEach((card, index) => {
      if (!card) return;

      const style = cardStyle(index, position.current) as Record<
        string,
        string | number
      >;

      card.style.setProperty("--side", String(style["--side"]));
      card.style.setProperty("--depth", String(style["--depth"]));
      card.style.zIndex = String(style.zIndex);
    });

    fillRefs.current.forEach((fill, index) => {
      fill?.style.setProperty(
        "--fill",
        barFill(index, position.current).toFixed(4)
      );
    });
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  /* Turns the ring to a card with a soft, non-bouncing settle */
  const turnTo = useCallback(
    (next: number) => {
      stop();
      target.current = next;
      setActive(wrapIndex(next));

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        position.current = next;
        velocity.current = 0;
        paint();
        return;
      }

      const stiffness = 90;
      const damping = 2 * Math.sqrt(stiffness);
      let last = performance.now();

      const tick = (now: number) => {
        let remaining = Math.min(Math.max(now - last, 0) / 1000, 0.05);
        last = now;

        while (remaining > 0) {
          const step = Math.min(remaining, 1 / 120);
          const pull =
            stiffness * (target.current - position.current) -
            damping * velocity.current;

          velocity.current += pull * step;
          position.current += velocity.current * step;
          remaining -= step;
        }

        if (
          Math.abs(target.current - position.current) < 0.0008 &&
          Math.abs(velocity.current) < 0.008
        ) {
          position.current = target.current;
          velocity.current = 0;
          frame.current = 0;
          paint();
          return;
        }

        paint();
        frame.current = requestAnimationFrame(tick);
      };

      frame.current = requestAnimationFrame(tick);
    },
    [paint, stop]
  );

  useEffect(() => stop, [stop]);

  /* Goes to a suite the shortest way around the ring */
  function showSuite(index: number) {
    let distance = wrapIndex(index - target.current);

    if (distance > COUNT / 2) distance -= COUNT;

    turnTo(target.current + distance);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;

    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPosition: position.current,
      stepWidth: Math.max(
        160,
        (cardRefs.current[0]?.offsetWidth ?? 400) * 0.75
      ),
      moved: false,
      lastX: event.clientX,
      lastTime: event.timeStamp,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;

    if (current.pointerId !== event.pointerId) return;

    if (!current.moved) {
      if (Math.abs(event.clientX - current.startX) < DRAG_THRESHOLD) return;

      stop();
      current.moved = true;
      current.startX = event.clientX;
      current.startPosition = position.current;
      velocity.current = 0;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }

    const elapsed = event.timeStamp - current.lastTime;

    if (elapsed > 0) {
      velocity.current =
        (-(event.clientX - current.lastX) / current.stepWidth / elapsed) *
        1000;
    }

    current.lastX = event.clientX;
    current.lastTime = event.timeStamp;

    /* One swipe turns the ring by one suite at most */
    const travelled = (event.clientX - current.startX) / current.stepWidth;
    position.current =
      current.startPosition - Math.max(-1, Math.min(1, travelled));
    paint();
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;

    if (current.pointerId !== event.pointerId) return;

    current.pointerId = -1;
    setDragging(false);

    const cancelled = event.type === "pointercancel";

    if (!current.moved) {
      if (cancelled) return;

      /* A tap or click: bring that photo to the front */
      const card = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-suite-index]"
      );

      if (card) showSuite(Number(card.dataset.suiteIndex));
      return;
    }

    /* The finger rested before letting go: no extra push */
    if (cancelled || event.timeStamp - current.lastTime > 90) {
      velocity.current = 0;
    }

    velocity.current = Math.max(-4, Math.min(4, velocity.current));

    const origin = Math.round(current.startPosition);
    const travelled =
      position.current - origin + velocity.current * 0.18;

    /* A quarter of the way is enough to go to the next suite */
    turnTo(
      Math.abs(travelled) > 0.25 ? origin + Math.sign(travelled) : origin
    );
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    let next = -1;

    if (event.key === "ArrowRight") next = wrapIndex(active + 1);
    if (event.key === "ArrowLeft") next = wrapIndex(active - 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = COUNT - 1;
    if (next < 0) return;

    event.preventDefault();
    showSuite(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div
      className={styles.carousel}
      role="group"
      aria-roledescription="carousel"
      aria-label="Our suites"
    >
      <div
        className={`${styles.stage} ${dragging ? styles.isDragging : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div className={styles.ring}>
          {UNITS.map((suite, index) => (
            <div
              key={suite.id}
              ref={(node) => {
                cardRefs.current[index] = node;
              }}
              data-suite-index={index}
              className={`${styles.card} ${
                index === active ? styles.isFront : ""
              }`}
              style={cardStyle(index, 0)}
            >
              <div className={styles.photo}>
                <Image
                  src={suite.heroImage}
                  alt={`${suite.name} interior`}
                  fill
                  draggable={false}
                  sizes="(max-width: 800px) 80vw, 640px"
                />

                {suite.id === selectedUnit && (
                  <span className={styles.selected}>Selected</span>
                )}
              </div>

              <div className={styles.plate}>
                <strong>{suite.shortName}</strong>
                <span>{suite.eyebrow}</span>
              </div>

              <div className={styles.mist} aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.arrow}
          onClick={() => turnTo(target.current - 1)}
          aria-label="Previous suite"
        >
          <ChevronLeft size={20} />
        </button>

        <div
          className={`${styles.progress} ${styles.tabs}`}
          role="tablist"
          aria-label="Choose a suite to view"
          onKeyDown={handleTabKey}
        >
          {UNITS.map((suite, index) => (
            <button
              key={suite.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`suite-tab-${suite.id}`}
              aria-controls={`suite-panel-${suite.id}`}
              aria-selected={index === active}
              tabIndex={index === active ? 0 : -1}
              className={styles.tab}
              onClick={() => showSuite(index)}
            >
              {suite.shortName}

              <span className={styles.bar} aria-hidden="true">
                <span
                  ref={(node) => {
                    fillRefs.current[index] = node;
                  }}
                  className={styles.fill}
                  style={{ "--fill": barFill(index, 0) } as CSSProperties}
                />
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.arrow}
          onClick={() => turnTo(target.current + 1)}
          aria-label="Next suite"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <div className={styles.panels}>
        {UNITS.map((suite, index) => {
          const isSelected = suite.id === selectedUnit;
          const nextAvailable =
            loading || availabilityError
              ? ""
              : findNextAvailable(suite, availability);

          return (
            <article
              key={suite.id}
              role="tabpanel"
              id={`suite-panel-${suite.id}`}
              aria-labelledby={`suite-tab-${suite.id}`}
              className={`${styles.panel} ${
                index === active ? styles.isOpen : ""
              }`}
            >
              <div className={styles.about}>
                <h3>{suite.name}</h3>

                <p className={styles.tagline}>{suite.tagline}</p>

                <p className={styles.description}>{suite.description}</p>

                <ul className={styles.highlights}>
                  {suite.highlights.map((highlight) => (
                    <li key={highlight}>
                      <Check size={15} /> {highlight}
                    </li>
                  ))}
                </ul>

                <div className={styles.specs}>
                  <span>
                    <BedDouble size={15} /> {suite.beds}
                  </span>

                  <span>
                    <Scan size={15} /> {suite.size}
                  </span>

                  <span>
                    <UsersRound size={15} /> Up to {suite.maxGuests}
                  </span>
                </div>
              </div>

              <div className={styles.booking}>
                <dl className={styles.rates}>
                  <div>
                    <dt>Weeknight</dt>
                    <dd>{formatMoney(suite.weekdayRate)}</dd>
                  </div>

                  <div>
                    <dt>Weekend</dt>
                    <dd>{formatMoney(suite.weekendRate)}</dd>
                  </div>

                  <div>
                    <dt>Next available</dt>
                    <dd>
                      {loading
                        ? "Loading…"
                        : availabilityError
                        ? "Unavailable"
                        : nextAvailable
                        ? formatDate(nextAvailable)
                        : "Soon!"}
                    </dd>
                  </div>
                </dl>

                <div className={styles.amenities}>
                  <p>What you’ll love:</p>

                  <div>
                    {amenities[suite.id].map(({ icon: Icon, label }) => (
                      <span key={label}>
                        <Icon size={15} /> {label}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className={`button ${
                    isSelected ? "button-primary" : "button-outline"
                  } full-width ${styles.choose}`}
                  onClick={() => onChoose(suite.id)}
                >
                  {isSelected ? (
                    <>
                      Selected — check dates <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      Choose {suite.shortName} <ArrowUpRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

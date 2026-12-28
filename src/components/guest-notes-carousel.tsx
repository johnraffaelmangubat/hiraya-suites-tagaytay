"use client";

/* =====================================================================
 * GUEST LOVE NOTES - a pile of postcards
 *
 * The front note can be swiped away and the next one comes up.
 *
 * To add or edit reviews, change the `testimonials` list in
 * staycation-site.tsx.
 * ===================================================================== */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Quote,
  Star,
} from "lucide-react";
import progress from "./suite-depth-carousel.module.css";
import styles from "./guest-notes-carousel.module.css";

/* EDIT: how long each note stays in front (milliseconds) */
const NOTE_TIME_MS = 6500;

/* Pixels the finger or mouse must move before it counts as a swipe */
const DRAG_THRESHOLD = 6;

export type GuestNote = {
  name: string;
  stay: string;
  quote: string;
  rating: number;
};

type GuestNotesCarouselProps = {
  notes: GuestNote[];
  /* The section heading and rating */
  children: ReactNode;
};

function wrapIndex(value: number, count: number) {
  return ((value % count) + count) % count;
}

/* Where a note sits. 0 = front, 1 and 2 = peeking out behind it,
 * between -1 and 0 = being swiped away to the left. */
function noteStyle(index: number, position: number, count: number) {
  let place = wrapIndex(index - position, count);

  if (place > count - 1) place -= count;

  const away = Math.max(0, -place);
  const behind = Math.max(0, place);
  /* Solid paper first, then it fades out as it leaves the pile */
  const visible =
    place < 0 ? Math.min(1, (0.95 - away) * 2) : Math.min(1, 3 - behind);

  return {
    "--away": away.toFixed(4),
    "--behind": Math.min(behind, 3).toFixed(4),
    "--lean": (Math.min(behind, 1) * (index % 2 ? 1 : -1)).toFixed(4),
    opacity: Math.max(0, visible).toFixed(4),
    visibility: visible <= 0.001 ? "hidden" : "visible",
    zIndex: Math.round((count - place) * 10),
  } as const;
}

/* Short notes get larger letters, long notes smaller ones */
function quoteSize(quote: string) {
  if (quote.length < 110) return styles.isShort;
  if (quote.length > 260) return styles.isLong;
  return "";
}

export default function GuestNotesCarousel({
  notes,
  children,
}: GuestNotesCarouselProps) {
  const count = notes.length;

  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [holding, setHolding] = useState(false); // mouse is over the notes
  const [stopped, setStopped] = useState(false); // pause button
  const [onScreen, setOnScreen] = useState(false);

  const paused = holding || stopped || dragging || !onScreen;

  const pileRef = useRef<HTMLDivElement | null>(null);
  const noteRefs = useRef<(HTMLElement | null)[]>([]);

  const position = useRef(0);
  const target = useRef(0);
  const velocity = useRef(0); // notes per second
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

  /* Moves the notes without re-rendering React on every frame */
  const paint = useCallback(() => {
    noteRefs.current.forEach((note, index) => {
      if (!note) return;

      const next = noteStyle(index, position.current, count);

      note.style.setProperty("--away", next["--away"]);
      note.style.setProperty("--behind", next["--behind"]);
      note.style.setProperty("--lean", next["--lean"]);
      note.style.opacity = next.opacity;
      note.style.visibility = next.visibility;
      note.style.zIndex = String(next.zIndex);
    });
  }, [count]);

  const stopMotion = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  /* Brings a note to the front with a soft settle */
  const turnTo = useCallback(
    (next: number) => {
      stopMotion();
      target.current = next;
      setActive(wrapIndex(next, count));

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        position.current = next;
        velocity.current = 0;
        paint();
        return;
      }

      const stiffness = 80;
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
    [count, paint, stopMotion]
  );

  useEffect(() => stopMotion, [stopMotion]);

  /* Only plays while guests can see it */
  useEffect(() => {
    const pile = pileRef.current;

    if (!pile) return;

    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.4 }
    );

    observer.observe(pile);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (
      paused ||
      count < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setTimeout(
      () => turnTo(target.current + 1),
      NOTE_TIME_MS
    );

    return () => window.clearTimeout(timer);
  }, [active, paused, count, turnTo]);

  /* Goes straight to a note from the progress bar */
  function showNote(index: number) {
    const distance = index - wrapIndex(target.current, count);

    if (Math.abs(distance) > 1) {
      /* Far away: start right next to it instead of flipping through all */
      stopMotion();
      velocity.current = 0;
      position.current = target.current + distance - Math.sign(distance);
    }

    turnTo(target.current + distance);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;

    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPosition: position.current,
      stepWidth: Math.max(180, event.currentTarget.offsetWidth * 0.6),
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

      stopMotion();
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

    const travelled = (event.clientX - current.startX) / current.stepWidth;
    position.current =
      current.startPosition - Math.max(-1, Math.min(1, travelled));
    paint();
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;

    if (current.pointerId !== event.pointerId) return;

    current.pointerId = -1;

    if (!current.moved) return;

    setDragging(false);

    /* The finger rested before letting go: no extra push */
    if (
      event.type === "pointercancel" ||
      event.timeStamp - current.lastTime > 90
    ) {
      velocity.current = 0;
    }

    velocity.current = Math.max(-4, Math.min(4, velocity.current));

    const origin = Math.round(current.startPosition);
    const travelled = position.current - origin + velocity.current * 0.18;

    /* A quarter of the way is enough to go to the next note */
    turnTo(
      Math.abs(travelled) > 0.25 ? origin + Math.sign(travelled) : origin
    );
  }

  return (
    <div
      className={styles.layout}
      role="group"
      aria-roledescription="carousel"
      aria-label="Guest reviews"
    >
      <div className={styles.heading}>{children}</div>

      <div
        ref={pileRef}
        className={`${styles.pile} ${dragging ? styles.isDragging : ""}`}
        aria-live={paused ? "polite" : "off"}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHolding(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setHolding(false);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {notes.map((note, index) => (
          <figure
            key={`${note.name}-${index}`}
            ref={(node) => {
              noteRefs.current[index] = node;
            }}
            className={styles.note}
            style={noteStyle(index, 0, count) as CSSProperties}
            aria-hidden={index !== active}
          >
            <Quote
              className={styles.mark}
              size={26}
              strokeWidth={1.3}
              aria-hidden="true"
            />

            <blockquote
              className={`${styles.quote} ${quoteSize(note.quote)}`}
            >
              “{note.quote}”
            </blockquote>

            <figcaption className={styles.from}>
              <div>
                <strong>{note.name.trim()}</strong>
                <span>{note.stay}</span>
              </div>

              <div
                className={styles.stars}
                role="img"
                aria-label={`${note.rating} out of 5 stars`}
              >
                {Array.from({ length: note.rating }, (_, star) => (
                  <Star key={star} size={13} fill="currentColor" />
                ))}
                </div>
              </figcaption>
            </figure>
        ))}
      </div>

      <div className={styles.controls}>
        <div className={styles.buttons}>
          <button
            type="button"
            className={progress.arrow}
            onClick={() => turnTo(target.current - 1)}
            aria-label="Previous review"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            className={progress.arrow}
            onClick={() => turnTo(target.current + 1)}
            aria-label="Next review"
          >
            <ChevronRight size={20} />
          </button>

          <button
            type="button"
            className={`${progress.arrow} ${styles.pause}`}
            onClick={() => setStopped((current) => !current)}
            aria-label={
              stopped ? "Play reviews automatically" : "Pause reviews"
            }
          >
            {stopped ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>

        <div
          className={`${progress.progress} ${styles.steps}`}
          role="group"
          aria-label="Choose a review"
        >
          {notes.map((note, index) => (
            <button
              key={`${note.name}-${index}`}
              type="button"
              className={progress.reviewStep}
              onClick={() => showNote(index)}
              aria-label={`Show review from ${note.name.trim()}`}
              aria-current={index === active ? "true" : undefined}
            >
              <span className={progress.bar}>
                <span
                  className={`${progress.fill} ${
                    index < active || (index === active && paused)
                      ? progress.isDone
                      : index === active
                      ? progress.isTiming
                      : ""
                  }`}
                  style={{ animationDuration: `${NOTE_TIME_MS}ms` }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

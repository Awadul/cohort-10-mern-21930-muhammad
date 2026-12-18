import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { EASE_TACTILE } from '../../brand/motion';
import styles from '../../pages/LandingPage.module.css';

const CARDS = [
  { id: 0, color: 'var(--color-sage-bg)', label: 'To Do' },
  { id: 1, color: 'var(--color-sand-bg)', label: 'In Progress' },
  { id: 2, color: 'var(--color-lavender-bg)', label: 'In Progress' },
];

const REST = [
  { x: -8, y: 16, r: -8 },
  { x: 0, y: 0, r: 2 },
  { x: 8, y: -16, r: 9 },
];

export default function LandingCardStack() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const [stagger, setStagger] = useState(0.8);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);

  const spread = stagger * 28;
  const extraRot = stagger * 7;

  function transformFor(i: number) {
    if (reduce || active === null) {
      const t = REST[i];
      return { x: t.x, y: t.y, r: t.r, scale: 1, z: i };
    }
    if (i === active) {
      return { x: 0, y: -44, r: 0, scale: 1.06, z: 10 };
    }
    const side = i < active ? -1 : 1;
    const t = REST[i];
    return { x: t.x + side * spread, y: t.y + (i === 0 ? 6 : -6), r: t.r + side * extraRot, scale: 1, z: i };
  }

  function focusCard(i: number, key: string) {
    let next: number | null = null;
    if (key === 'ArrowRight' || key === 'ArrowDown') next = (i + 1) % CARDS.length;
    else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (i - 1 + CARDS.length) % CARDS.length;
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = CARDS.length - 1;
    if (next === null) return;
    cardRefs.current[next]?.focus();
  }

  function selectCard(i: number) {
    setActive((a) => (a === i ? null : i));
  }

  const readout = reduce
    ? 'rest'
    : active === null
      ? 'rest'
      : `card ${active + 1} · ${CARDS[active].label}`;

  return (
    <div className={styles.heroFigure} role="group" aria-label="Sample board cards">
      <div className={styles.heroFigureStage}>
        {CARDS.map((card, i) => {
          const t = transformFor(i);
          return (
            <motion.div
              key={card.id}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={styles.heroFigureCard}
              style={{ background: card.color, zIndex: t.z }}
              animate={{ x: t.x, y: t.y, rotate: t.r, scale: t.scale }}
              transition={reduce ? { duration: 0 } : { duration: 0.35, ease: EASE_TACTILE }}
              role={reduce ? undefined : 'button'}
              tabIndex={reduce ? undefined : 0}
              aria-label={reduce ? undefined : `${card.label}, card ${i + 1} of ${CARDS.length}`}
              aria-pressed={reduce ? undefined : active === i}
              onHoverStart={() => {
                if (!reduce) setActive(i);
              }}
              onHoverEnd={() => {
                if (!reduce) setActive(null);
              }}
              onKeyDown={(e) => {
                if (reduce) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectCard(i);
                  return;
                }
                focusCard(i, e.key);
              }}
              onClick={() => {
                if (!reduce) selectCard(i);
              }}
            >
              <span className={styles.heroFigureCardLabel}>{card.label}</span>
            </motion.div>
          );
        })}
      </div>
      <div className={styles.heroFigureReadout} aria-live="polite">
        <span className={styles.heroFigureReadoutText}>{readout}</span>
        {!reduce && (
          <label className={styles.heroFigureSliderLabel}>
            stagger
            <input
              type="range"
              min={0.4}
              max={1.2}
              step={0.4}
              value={stagger}
              onChange={(e) => setStagger(Number(e.target.value))}
              aria-label="Stagger"
            />
            <span className={styles.heroFigureSliderValue}>{stagger.toFixed(1)}</span>
          </label>
        )}
      </div>
    </div>
  );
}
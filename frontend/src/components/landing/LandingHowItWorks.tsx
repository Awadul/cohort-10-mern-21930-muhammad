import { motion, useReducedMotion } from 'framer-motion';
import { PenLine, Columns3, BarChart2 } from 'lucide-react';
import { EASE_TACTILE } from '../../brand/motion';
import styles from '../../pages/LandingPage.module.css';

const STEPS = [
  {
    number: '01',
    icon: <PenLine size={18} strokeWidth={1.5} />,
    title: 'Capture',
    body: 'Jot rough thoughts in the Scratchpad. No account needed to start.',
  },
  {
    number: '02',
    icon: <Columns3 size={18} strokeWidth={1.5} />,
    title: 'Move',
    body: 'Promote a draft to your Board and move it through To Do, In Progress, Done.',
  },
  {
    number: '03',
    icon: <BarChart2 size={18} strokeWidth={1.5} />,
    title: 'Finish',
    body: 'See how much you have completed, with no streak to break.',
  },
] as const;

export default function LandingHowItWorks() {
  const shouldReduceMotion = useReducedMotion();

  const reveal = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.25 },
          transition: { duration: 0.45, delay, ease: EASE_TACTILE },
        };

  return (
    <section
      id="how-it-works"
      className={styles.howItWorksSection}
      aria-labelledby="how-it-works-heading"
    >
      <div className={styles.howItWorksInner}>
        <motion.h2
          id="how-it-works-heading"
          className={styles.sectionHeading}
          {...reveal()}
        >
          Capture, move, finish
        </motion.h2>
        <motion.p className={styles.sectionLead} {...reveal(0.05)}>
          One short path from a rough thought to a finished plan.
        </motion.p>
        <div className={styles.howItWorksGrid}>
          {STEPS.map((step, idx) => (
            <motion.div
              key={step.number}
              className={styles.howItWorksStep}
              {...reveal(0.1 + idx * 0.06)}
            >
              <span className={styles.howItWorksNumber}>{step.number}</span>
              <span className={styles.howItWorksIcon}>{step.icon}</span>
              <h3 className={styles.howItWorksTitle}>{step.title}</h3>
              <p className={styles.howItWorksBody}>{step.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

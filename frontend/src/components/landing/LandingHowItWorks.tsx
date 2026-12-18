import styles from '../../pages/LandingPage.module.css';

const STEPS = [
  {
    number: '01',
    title: 'Capture',
    body: 'Jot rough thoughts in the Scratchpad. No account needed to start.',
  },
  {
    number: '02',
    title: 'Move',
    body: 'Promote a draft to your Board and move it through To Do, In Progress, and Done.',
  },
  {
    number: '03',
    title: 'Finish',
    body: 'See how much you have completed, with no streak to break.',
  },
] as const;

export default function LandingHowItWorks() {
  return (
    <section
      id="how-it-works"
      className={styles.howItWorksSection}
      aria-labelledby="how-it-works-heading"
    >
      <div className={styles.howItWorksInner}>
        <h2 id="how-it-works-heading" className={styles.sectionHeading}>
          Capture, move, finish
        </h2>
        <p className={styles.sectionLead}>One short path from a rough thought to a finished plan.</p>
        <ol className={styles.howItWorksGrid}>
          {STEPS.map((step) => (
            <li key={step.number} className={styles.howItWorksStep}>
              <span className={styles.howItWorksNumber}>{step.number}</span>
              <h3 className={styles.howItWorksTitle}>{step.title}</h3>
              <p className={styles.howItWorksBody}>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

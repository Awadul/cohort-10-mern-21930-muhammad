import { useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import PinnateMark from '../components/brand/PinnateMark';
import { useAuth } from '../context/AuthContext';
import LandingHero from '../components/landing/LandingHero';
import LandingFeatureTabs from '../components/landing/LandingFeatureTabs';
import LandingHowItWorks from '../components/landing/LandingHowItWorks';
import LandingScrollThread from '../components/landing/LandingScrollThread';
import PublicTopNav from '../components/PublicTopNav';
import { TransitionLink } from '../context/PageTransitionContext';
import styles from './LandingPage.module.css';

function PinnedNoteCta() {
  return (
    <section className={styles.pinnedCtaSection} aria-label="Get started">
      <div className={styles.pinnedCtaCard} data-thread-anchor="cta-card">
        <span className={styles.pinnedCtaPin} data-thread-anchor="cta-pin" aria-hidden="true" />
        <h2 className={styles.pinnedCtaHeading}>
          Start writing in a place that stays out of your way.
        </h2>
        <p className={styles.pinnedCtaBody}>
          Create an account to sync across devices, or open the local Scratchpad today.
        </p>
        <div className={styles.ctaGroup}>
          <TransitionLink to="/signup" className={styles.primaryCta}>
            <span>Get started</span>
            <ArrowRight size={16} strokeWidth={1.5} />
          </TransitionLink>
          <Link to="/scratchpad" className={styles.secondaryLink}>
            Try Scratchpad
          </Link>
          <TransitionLink to="/login" className={styles.secondaryLink}>
            Log in
          </TransitionLink>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const canvasRef = useRef<HTMLDivElement>(null);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <PublicTopNav variant="night" />

        <div ref={canvasRef} className={styles.mainCanvas}>
          <LandingScrollThread containerRef={canvasRef} />

          <main>
            <LandingHero />
            <LandingFeatureTabs />
            <LandingHowItWorks />
            <PinnedNoteCta />
          </main>

          <footer className={styles.footer}>
            <PinnateMark size={20} surface="light" />
            <span>Pinnate</span>
            <span className={styles.pronounceInline}>(PIN-ayt)</span>
            <span aria-hidden="true">·</span>
            <span>Pin it. Move it. Finish it.</span>
          </footer>
        </div>
      </div>
    </MotionConfig>
  );
}

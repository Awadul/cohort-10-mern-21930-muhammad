import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PinnateBrand from './brand/PinnateBrand';
import { TransitionLink } from '../context/PageTransitionContext';
import styles from './PublicTopNav.module.css';

export interface PublicTopNavProps {
  variant?: 'default' | 'night';
}

export default function PublicTopNav({ variant = 'default' }: PublicTopNavProps) {
  const isNight = variant === 'night';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!isNight) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isNight]);

  return (
    <header
      className={`${styles.topNav} ${isNight ? styles.topNavNight : ''} ${
        isNight && scrolled ? styles.topNavScrolled : ''
      }`}
    >
      <div className={styles.topNavInner}>
        <Link to="/" className={styles.brand}>
          <PinnateBrand markSize={32} surface={isNight ? 'light' : 'dark'} />
        </Link>

        <nav className={styles.navActions} aria-label="Public navigation">
          <TransitionLink to="/login" className={styles.secondaryLink}>
            Log in
          </TransitionLink>
          <TransitionLink to="/signup" className={styles.primaryCta}>
            Get started
          </TransitionLink>
        </nav>
      </div>
    </header>
  );
}

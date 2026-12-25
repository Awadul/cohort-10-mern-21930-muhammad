import styles from '../../pages/AuthSplitLayout.module.css';

/**
 * Decorative ink-toned mountain and fog layers behind the auth card.
 * Colors use the existing Pinnate ink/zinc and paper tokens only.
 */
export default function AuthBackdrop() {
  return (
    <svg
      className={styles.backdrop}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="authSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3f3f46" />
          <stop offset="42%" stopColor="#27272a" />
          <stop offset="100%" stopColor="#18181b" />
        </linearGradient>
        <filter id="authFogBlur" x="-25%" y="-60%" width="150%" height="220%">
          <feGaussianBlur stdDeviation="42" />
        </filter>
      </defs>

      <rect width="1440" height="900" fill="url(#authSky)" />

      <g filter="url(#authFogBlur)" opacity="0.55">
        <ellipse cx="240" cy="190" rx="380" ry="120" fill="#fafafa" opacity="0.16" />
        <ellipse cx="1140" cy="160" rx="430" ry="130" fill="#fafafa" opacity="0.14" />
        <ellipse cx="720" cy="520" rx="540" ry="170" fill="#fafafa" opacity="0.08" />
      </g>

      <path
        d="M0 430 C 140 356 256 330 384 380 C 504 428 590 300 720 300 C 842 300 922 392 1052 350 C 1182 308 1302 258 1440 300 L1440 900 L0 900 Z"
        fill="#52525b"
        opacity="0.42"
      />
      <path
        d="M0 560 C 160 470 280 442 420 500 C 560 560 680 430 820 452 C 960 474 1040 580 1180 520 C 1292 470 1370 450 1440 470 L1440 900 L0 900 Z"
        fill="#3f3f46"
        opacity="0.72"
      />
      <path
        d="M0 690 C 160 610 280 610 420 660 C 560 710 700 600 860 620 C 1000 638 1120 720 1260 680 C 1340 656 1400 640 1440 650 L1440 900 L0 900 Z"
        fill="#27272a"
      />
      <path
        d="M0 810 C 180 750 340 760 500 790 C 680 824 800 740 980 760 C 1140 778 1280 830 1440 790 L1440 900 L0 900 Z"
        fill="#18181b"
      />
    </svg>
  );
}

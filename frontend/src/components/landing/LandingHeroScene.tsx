import styles from '../../pages/LandingPage.module.css';

interface Star {
  x: number;
  y: number;
  size: number;
  opacity: number;
  twinkle: boolean;
  duration: number;
  delay: number;
}

function buildStars(): Star[] {
  let seed = 21;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const stars: Star[] = [];
  for (let i = 0; i < 34; i++) {
    stars.push({
      x: Math.round(rand() * 1000) / 10,
      y: Math.round(rand() * 86 * 10) / 10,
      size: Math.round((1 + rand() * 1.8) * 10) / 10,
      opacity: Math.round((0.3 + rand() * 0.5) * 100) / 100,
      twinkle: i % 4 === 0,
      duration: Math.round((3.2 + rand() * 4.5) * 10) / 10,
      delay: Math.round(rand() * 5 * 10) / 10,
    });
  }
  return stars;
}

const STARS = buildStars();

/**
 * Night-sky hero backdrop. Patterns follow 21st.dev "Aurora Hero"
 * (masked grid, drifting light, film grain) and "Starry Sky Background"
 * (seeded stars, twinkling, rare shooting stars).
 */
export default function LandingHeroScene() {
  return (
    <div className={styles.heroScene} aria-hidden="true">
      <div className={styles.heroGrid} />
      <div className={`${styles.heroAurora} ${styles.heroAuroraOne}`} />
      <div className={`${styles.heroAurora} ${styles.heroAuroraTwo}`} />
      <div className={`${styles.heroAurora} ${styles.heroAuroraThree}`} />
      <div className={styles.heroStars}>
        {STARS.map((star, i) => (
          <span
            key={i}
            className={`${styles.heroStar} ${star.twinkle ? styles.heroStarTwinkle : ''}`}
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
              animationDuration: star.twinkle ? `${star.duration}s` : undefined,
              animationDelay: star.twinkle ? `-${star.delay}s` : undefined,
            }}
          />
        ))}
      </div>
      <span className={`${styles.heroMeteor} ${styles.heroMeteorOne}`} />
      <span className={`${styles.heroMeteor} ${styles.heroMeteorTwo}`} />
      <div className={styles.heroGrain} />
    </div>
  );
}

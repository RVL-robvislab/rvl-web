import Reveal from "../Reveal/Reveal";
import styles from "./PageHero.module.css";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  accent?: "blue" | "violet" | "coral";
};

export default function PageHero({ eyebrow, title, accent = "blue" }: PageHeroProps) {
  return (
    <section className={`${styles.hero} ${styles[accent]}`}>
      <Reveal className={styles.content}>
        <div className={styles.heading}>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
        </div>
      </Reveal>
    </section>
  );
}

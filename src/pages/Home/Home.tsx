import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { content, getPresenter } from "../../content/loadContent";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import ResearchCard from "../../components/ResearchCard/ResearchCard";
import Reveal from "../../components/Reveal/Reveal";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Home.module.css";

export default function Home() {
  const { t } = useTranslation();
  const language = useLanguage();
  const upcoming = content.schedule.slice(0, 4);

  return (
    <>
      <section className={styles.hero}>
        <div className={`container ${styles.heroInner}`}>
          <Reveal className={styles.heroContent}>
            <div className={styles.heroHeading}>
              <p className="eyebrow">{t("home.eyebrow")}</p>
              <h1>{content.site.name}</h1>
            </div>
            <div className={styles.heroLinks}>
              <Link className={styles.primaryLink} to="/research">
                {t("common.explore")} <ArrowIcon />
              </Link>
              <Link className={styles.secondaryLink} to="/join">
                {t("common.join")}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section container">
        <Reveal>
          <h2 className="section-heading">{t("home.researchEyebrow")}</h2>
        </Reveal>
        <div className={styles.researchGrid}>
          {content.site.researchAreas.map((area) => (
            <Reveal key={area.id}>
              <ResearchCard area={area} compact />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section container">
        <Reveal>
          <div className={styles.scheduleHeading}>
            <div>
              <p className="eyebrow">{t("home.scheduleEyebrow")}</p>
              <h2 className="section-heading">{t("home.scheduleTitle")}</h2>
            </div>
            <div>
              <Link className="text-link" to="/schedule">
                {t("common.viewAll")} <ArrowIcon />
              </Link>
            </div>
          </div>
        </Reveal>
        <Reveal>
          <div className={styles.scheduleList}>
            {upcoming.map((entry) => {
              const presenter = getPresenter(entry);
              return (
                <article key={entry.id}>
                  <div className={styles.scheduleMeta}>
                    <time dateTime={entry.weekOf}>
                      {entry.weekOf.replaceAll("-", ".")}
                    </time>
                  </div>
                  <h3>{entry.paper.title}</h3>
                  <p>
                    {presenter.name[language]} · {entry.paper.venue}
                  </p>
                </article>
              );
            })}
          </div>
        </Reveal>
      </section>
    </>
  );
}

import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import PageHero from "../../components/PageHero/PageHero";
import ResearchCard from "../../components/ResearchCard/ResearchCard";
import Reveal from "../../components/Reveal/Reveal";
import styles from "./Research.module.css";

export default function Research() {
  const { t } = useTranslation();

  return (
    <>
      <PageHero
        eyebrow={t("research.eyebrow")}
        title={t("research.title")}
        accent="violet"
      />
      <section className="section container">
        <Reveal>
          <p className="eyebrow">{t("research.focus")}</p>
        </Reveal>
        <div className={styles.areas}>
          {content.site.researchAreas.map((area) => (
            <Reveal key={area.id}>
              <div id={area.id}>
                <ResearchCard area={area} />
              </div>
            </Reveal>
          ))}
        </div>
      </section>
      <section className={`section ${styles.loopSection}`}>
        <div className="container">
          <Reveal>
            <h2 className="section-heading">{t("research.approachTitle")}</h2>
          </Reveal>
          <Reveal>
            <ol className={styles.loop}>
              <li>
                <span>01</span>
                <strong>{t("research.steps.observe")}</strong>
              </li>
              <li>
                <span>02</span>
                <strong>{t("research.steps.represent")}</strong>
              </li>
              <li>
                <span>03</span>
                <strong>{t("research.steps.act")}</strong>
              </li>
            </ol>
          </Reveal>
        </div>
      </section>
    </>
  );
}

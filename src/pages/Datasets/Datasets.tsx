import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHero from "../../components/PageHero/PageHero";
import Reveal from "../../components/Reveal/Reveal";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Datasets.module.css";

export default function Datasets() {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <>
      <PageHero
        eyebrow={t("datasets.eyebrow")}
        title={t("datasets.title")}
        accent="blue"
      />
      <section className="section container">
        <Reveal>
          <div className={styles.intro}>
            <h2 className="section-heading">{t("datasets.introTitle")}</h2>
            <p>{t("datasets.intro")}</p>
          </div>
        </Reveal>

        <div className={styles.collection}>
          <Reveal>
            <p className="eyebrow">{t("datasets.collection")}</p>
          </Reveal>
          <div className={styles.grid}>
            {content.datasets.map((dataset, index) => {
              const cardContent = (
                <>
                  <div className={styles.cardTop}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span>{dataset.type === "external" ? "RGB" : "UAV"}</span>
                  </div>
                  <div className={styles.visual} aria-hidden="true">
                    <span>{dataset.name.slice(0, 1)}</span>
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className={styles.cardBody}>
                    <p>{dataset.fullName}</p>
                    <h3>{dataset.name}</h3>
                    <p className={styles.description}>
                      {dataset.description[language]}
                    </p>
                  </div>
                  <span className={styles.cardLink}>
                    {dataset.type === "external"
                      ? t("datasets.visitWebsite")
                      : t("datasets.viewDownloads")}
                    <ArrowIcon external={dataset.type === "external"} />
                  </span>
                </>
              );

              return (
                <Reveal key={dataset.id}>
                  {dataset.type === "external" ? (
                    <a
                      className={styles.card}
                      href={dataset.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <Link className={styles.card} to={`/datasets/${dataset.id}`}>
                      {cardContent}
                    </Link>
                  )}
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

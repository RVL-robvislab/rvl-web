import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Datasets.module.css";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { supportsViewTransitions } from "../../utils/viewTransitions";

export default function Datasets() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();

  return (
    <>
      <PageHeading pageId="datasets" />
      <section className="section container">
        <div className={styles.collection}>
          <p className="label">{t("datasets.collection")}</p>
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
                <div key={dataset.id}>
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
                    <Link
                      className={styles.card}
                      to={localizedPath(`/datasets/${dataset.id}`)}
                      viewTransition={supportsViewTransitions()}
                    >
                      {cardContent}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

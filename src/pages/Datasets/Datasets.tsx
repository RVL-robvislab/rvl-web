import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./Datasets.module.css";

export default function Datasets() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();

  return (
    <>
      <PageHeading pageId="datasets" />
      <div className={`container ${styles.grid}`}>
        {content.datasets.length === 0 && (
          <p className={styles.empty}>{t("datasets.empty")}</p>
        )}
        {content.datasets.map((dataset) => (
          <article key={dataset.id} className={`reveal ${styles.card}`}>
            <p className={styles.badge}>
              {dataset.type === "download"
                ? t("datasets.filesCount", { count: dataset.files.length })
                : t("datasets.external")}
            </p>
            <p className={styles.fullName}>{dataset.fullName}</p>
            <h2>{dataset.name}</h2>
            <p className={styles.description}>{dataset.description[language]}</p>
            {dataset.type === "download" ? (
              <Link className="button" to={localizedPath(`/datasets/${dataset.id}`)}>
                {t("datasets.viewDownloads")} →
              </Link>
            ) : (
              <a
                className="button"
                href={dataset.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("datasets.visitWebsite")} ↗
              </a>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

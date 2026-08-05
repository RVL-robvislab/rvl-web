import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHero from "../../components/PageHero/PageHero";
import Reveal from "../../components/Reveal/Reveal";
import { getDataset } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import NotFound from "../NotFound/NotFound";
import styles from "./DatasetDetail.module.css";

export default function DatasetDetail() {
  const { datasetId } = useParams();
  const { t } = useTranslation();
  const language = useLanguage();

  let dataset;

  try {
    dataset = getDataset(datasetId ?? "");
  } catch {
    return <NotFound />;
  }

  if (dataset.type !== "download") {
    return <NotFound />;
  }

  return (
    <>
      <PageHero
        eyebrow={t("datasets.detailEyebrow")}
        title={dataset.name}
        accent="blue"
      />
      <section className="section container">
        <Reveal>
          <Link className={styles.back} to="/datasets">
            <span aria-hidden="true">←</span> {t("common.back")}
          </Link>
          <div className={styles.intro}>
            <div>
              <p className="eyebrow">{dataset.fullName}</p>
              <h2 className="section-heading">{t("datasets.downloadsTitle")}</h2>
            </div>
            <div className={styles.summary}>
              <p>{dataset.description[language]}</p>
              <span>
                {t("datasets.availableFiles", { count: dataset.files.length })}
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className={styles.downloads}>
            <div className={styles.tableHeader} aria-hidden="true">
              <span>{t("datasets.file")}</span>
              <span>{t("datasets.size")}</span>
              <span>{t("datasets.download")}</span>
            </div>
            {dataset.files.map((file, index) => (
              <a
                key={file.name}
                className={styles.file}
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className={styles.index}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{file.name}</strong>
                <span className={styles.size}>{file.size}</span>
                <span className={styles.action}>
                  {t("datasets.download")} <ArrowIcon external />
                </span>
              </a>
            ))}
          </div>
          <p className={styles.note}>{t("datasets.downloadsIntro")}</p>
        </Reveal>
      </section>
    </>
  );
}

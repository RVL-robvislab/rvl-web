import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import NotFound from "../NotFound/NotFound";
import styles from "./DatasetDetail.module.css";

export default function DatasetDetail() {
  const { datasetId } = useParams();
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const dataset = content.datasets.find(({ id }) => id === datasetId);

  if (!dataset || dataset.type !== "download") return <NotFound />;

  return (
    <>
      <PageHeading
        pageId="datasets"
        title={dataset.name}
        lead={dataset.fullName}
        back={<Link to={localizedPath("/datasets")}>← {t("common.back")}</Link>}
      />
      <div className={`container ${styles.body}`}>
        <p className={styles.description}>{dataset.description[language]}</p>
        <h2>
          {t("datasets.downloadsTitle")}
          <span className={styles.count}>{dataset.files.length}</span>
        </h2>
        <ul className={styles.files}>
          {dataset.files.map((file) => (
            <li key={file.url}>
              <div>
                <p className={styles.name}>{file.name}</p>
                <p className={styles.size}>{file.size}</p>
              </div>
              <a
                className={styles.download}
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("datasets.download")} ↓
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

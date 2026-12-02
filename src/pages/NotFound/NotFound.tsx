import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./NotFound.module.css";

export default function NotFound() {
  const { t } = useTranslation();
  const localizedPath = useLocalizedPath();

  return (
    <section className={styles.band}>
      <div className={`container ${styles.page}`}>
        <p className={styles.code} aria-hidden="true">
          404
        </p>
        <h1>{t("notFound.title")}</h1>
        <Link className="button" to={localizedPath("/")}>
          ← {t("notFound.back")}
        </Link>
      </div>
    </section>
  );
}

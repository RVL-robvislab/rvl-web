import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import styles from "./NotFound.module.css";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";

export default function NotFound() {
  const { t } = useTranslation();
  const localizedPath = useLocalizedPath();

  return (
    <section className={styles.page}>
      <div className="container">
        <h1>{t("notFound.title")}</h1>
        <Link className="text-link" to={localizedPath("/")}>
          {t("notFound.back")} <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import styles from "./NotFound.module.css";

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <section className={styles.page}>
      <div className="container">
        <p className="eyebrow">{t("notFound.eyebrow")}</p>
        <h1>{t("notFound.title")}</h1>
        <Link className="text-link" to="/">
          {t("notFound.back")} <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}

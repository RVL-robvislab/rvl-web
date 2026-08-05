import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import logoUrl from "../../../assets/logo.png";
import { content } from "../../content/loadContent";
import ArrowIcon from "../ArrowIcon/ArrowIcon";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { usePageOrder } from "../../hooks/usePageOrder";
import { supportsViewTransitions } from "../../utils/viewTransitions";
import styles from "./Footer.module.css";

export default function Footer() {
  const { t } = useTranslation();
  const localizedPath = useLocalizedPath();
  const { current } = usePageOrder();
  const viewTransition = Boolean(current) && supportsViewTransitions();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div>
            <img className={styles.logo} src={logoUrl} alt={content.site.name} />
          </div>
          <Link
            className={styles.join}
            to={localizedPath("/join")}
            viewTransition={viewTransition}
          >
            {t("common.join")} <ArrowIcon />
          </Link>
        </div>
        <div className={styles.bottom}>
          <span>© {new Date().getFullYear()} Robot Vision Lab</span>
        </div>
      </div>
    </footer>
  );
}

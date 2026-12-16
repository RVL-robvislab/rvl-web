import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import logoUrl from "../../../assets/logo.png";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./Footer.module.css";

/* Navy footer: who we are, the site map, and how to reach us. */
export default function Footer() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const { name, affiliation, nav, contact } = content.site;

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.columns}`}>
        <div className={styles.brand}>
          <img src={logoUrl} alt={name} />
          <p>{affiliation[language === "zh" ? "zh" : "en"]}</p>
        </div>

        <nav aria-label={t("footer.sitemap")}>
          <h2>{t("footer.sitemap")}</h2>
          <ul>
            {nav.map((item) => (
              <li key={item.id}>
                <NavLink to={localizedPath(item.route)} end={item.route === "/"}>
                  {item.label[language]}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2>{t("join.contact")}</h2>
          <ul>
            <li>
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </li>
            <li>
              <a href={contact.phoneUrl}>{contact.phone}</a>
            </li>
            <li>
              <a href={contact.mapUrl} target="_blank" rel="noreferrer">
                {contact.address[language]}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <p className={`container ${styles.copyright}`}>
        © {new Date().getFullYear()} {name}
      </p>
    </footer>
  );
}

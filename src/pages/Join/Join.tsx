import { useTranslation } from "react-i18next";
import eyeRobotLogo from "../../../assets/rvl-eye-robot-logo-v3-transparent-trimmed.png";
import { content } from "../../content/loadContent";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHeading from "../../components/PageHeading/PageHeading";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Join.module.css";

export default function Join() {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <>
      <PageHeading
        pageId="join"
        subtitle={content.site.joinIntro[language]}
        artwork={eyeRobotLogo}
      />
      <section className={`section container ${styles.contact}`}>
        <div className={styles.heading}>
          <p className="label">{t("join.contact")}</p>
          <a
            className={styles.emailButton}
            href={`mailto:${content.site.contact.email}`}
          >
            {t("join.emailUs")} <ArrowIcon />
          </a>
        </div>
        <div className={styles.infoGrid}>
          <article>
            <span>01</span>
            <h3>{t("common.email")}</h3>
            <a href={`mailto:${content.site.contact.email}`}>
              {content.site.contact.email}
            </a>
          </article>
          <article>
            <span>02</span>
            <h3>{t("join.location")}</h3>
            <p>{content.site.contact.address[language]}</p>
            <a href={content.site.contact.mapUrl} target="_blank" rel="noreferrer">
              {t("join.visitMap")} <ArrowIcon external />
            </a>
          </article>
          <article>
            <span>03</span>
            <h3>{t("join.phone")}</h3>
            <a href={content.site.contact.phoneUrl}>{content.site.contact.phone}</a>
          </article>
          <article className={styles.mapArticle}>
            <span>04</span>
            <div className={styles.mapFrame}>
              <iframe
                src={content.site.contact.mapEmbedUrl}
                title={`${t("join.location")} — Google Maps`}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </article>
        </div>
      </section>
    </>
  );
}

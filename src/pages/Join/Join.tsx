import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHero from "../../components/PageHero/PageHero";
import Reveal from "../../components/Reveal/Reveal";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Join.module.css";

export default function Join() {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <>
      <PageHero eyebrow={t("join.eyebrow")} title={t("join.title")} accent="coral" />
      <section className={`section container ${styles.contact}`}>
        <Reveal>
          <div className={styles.heading}>
            <div>
              <h2 className="section-heading">{t("join.contactTitle")}</h2>
            </div>
            <a
              className={styles.emailButton}
              href={`mailto:${content.site.contact.email}`}
            >
              {t("join.emailUs")} <ArrowIcon />
            </a>
          </div>
        </Reveal>
        <Reveal>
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
              <a href={`tel:${content.site.contact.phone}`}>
                {content.site.contact.phone}
              </a>
            </article>
            <article>
              <span>04</span>
              <h3>{t("join.social")}</h3>
              <div className={styles.socials}>
                {content.site.social.map((link) => (
                  <a key={link.label} href={link.url} target="_blank" rel="noreferrer">
                    {link.label} <ArrowIcon external />
                  </a>
                ))}
              </div>
            </article>
          </div>
        </Reveal>
      </section>
    </>
  );
}

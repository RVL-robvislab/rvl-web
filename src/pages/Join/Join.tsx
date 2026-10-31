import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Join.module.css";

/* Where the home page's "apply" leads: write to us, find us (map embed). */
export default function Join() {
  const { t } = useTranslation();
  const language = useLanguage();
  const { contact, social, joinIntro } = content.site;

  return (
    <>
      <PageHeading pageId="join" lead={joinIntro[language]} />
      <div className={`container ${styles.layout}`}>
        <div className={styles.contact}>
          <a className="button" href={`mailto:${contact.email}`}>
            {t("join.emailUs")} →
          </a>
          <dl className={styles.list}>
            <dt>{t("common.email")}</dt>
            <dd>
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </dd>
            <dt>{t("join.phone")}</dt>
            <dd>
              <a href={contact.phoneUrl}>{contact.phone}</a>
            </dd>
            <dt>{t("join.location")}</dt>
            <dd>{contact.address[language]}</dd>
            {social.length > 0 && (
              <>
                <dt>{t("join.social")}</dt>
                <dd className={styles.inline}>
                  {social.map((item) => (
                    <a key={item.url} href={item.url} target="_blank" rel="noreferrer">
                      {item.label}
                    </a>
                  ))}
                </dd>
              </>
            )}
          </dl>
        </div>
        <iframe
          className={styles.map}
          src={contact.mapEmbedUrl}
          title={`${t("join.location")} — Google Maps`}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </>
  );
}

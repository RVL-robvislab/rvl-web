import { useTranslation } from "react-i18next";
import type { SiteConfig } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./CallForPapers.module.css";

type Cfp = NonNullable<SiteConfig["callForPapers"]>;

/** Today in Asia/Taipei as YYYY-MM-DD, read in the browser at render time. */
const todayIso = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

/*
 * Call for papers of a conference the lab organises: name, when and where, the
 * important dates (passed ones dimmed, the next one marked) and two links out.
 * Hidden once the conference is over.
 */
export default function CallForPapers({ cfp }: { cfp: Cfp }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const today = todayIso();
  if (today > cfp.hideAfter) return null;

  const format = new Intl.DateTimeFormat(language === "zh" ? "zh-TW" : "en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: language === "zh" ? "numeric" : "short",
    day: "numeric",
  });
  const next = cfp.deadlines.find((deadline) => deadline.date >= today);

  return (
    <section id="call-for-papers" className={`container ${styles.section}`}>
      <div className={styles.card}>
        <div className={styles.main}>
          <p className={styles.eyebrow}>{t("home.cfpEyebrow")}</p>
          <h2 className={styles.title}>{cfp.acronym}</h2>
          <p className={styles.name} lang="en">
            {cfp.name}
          </p>
          {cfp.theme && (
            <p className={styles.theme} lang="en">
              {cfp.theme}
            </p>
          )}
          <p className={styles.meta}>
            <span>{cfp.dates[language]}</span>
            <span aria-hidden="true">·</span>
            <span>{cfp.location[language]}</span>
          </p>
          {cfp.hostNote && <p className={styles.note}>{cfp.hostNote[language]}</p>}
          <div className={styles.actions}>
            <a
              className={`button ${styles.primary}`}
              href={cfp.cfpUrl ?? cfp.url}
              target="_blank"
              rel="noreferrer"
            >
              {t("home.cfpSubmit")}
            </a>
            <a
              className={`button ${styles.secondary}`}
              href={cfp.url}
              target="_blank"
              rel="noreferrer"
            >
              {t("home.cfpSite")}
            </a>
          </div>
        </div>

        {cfp.deadlines.length > 0 && (
          <div className={styles.dates}>
            <h3>{t("home.cfpDates")}</h3>
            <ol>
              {cfp.deadlines.map((deadline) => {
                const state =
                  deadline.date < today
                    ? styles.past
                    : deadline === next
                      ? styles.next
                      : "";
                return (
                  <li key={deadline.date + deadline.label.en} className={state}>
                    <time dateTime={deadline.date}>
                      {format.format(new Date(`${deadline.date}T00:00:00Z`))}
                    </time>
                    <span>
                      {deadline.label[language]}
                      {deadline === next && (
                        <em className={styles.badge}>{t("home.cfpNext")}</em>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

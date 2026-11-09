import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content, getPresenter } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { groupByWeek, scheduleStatus, TRACKS } from "../../utils/week";
import styles from "./Schedule.module.css";

// Newest first: upcoming and current weeks on top.
const weeks = groupByWeek(content.schedule).reverse();

/* Weekly paper talks. The current / next week is marked on its own card, not repeated. */
export default function Schedule() {
  const { t } = useTranslation();
  const language = useLanguage();
  const status = scheduleStatus(content.schedule);
  const format = new Intl.DateTimeFormat(language === "zh" ? "zh-TW" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const tagFor = (weekOf: string) =>
    status.kind === "scheduled" && status.weekOf === weekOf
      ? t("schedule.thisWeek")
      : status.kind === "unscheduled" && status.next?.weekOf === weekOf
        ? t("schedule.upNext")
        : null;

  return (
    <>
      <PageHeading pageId="schedule" />
      <div className={`container ${styles.weeks}`}>
        {status.kind !== "scheduled" && (
          <p className={styles.note}>
            {status.kind === "empty"
              ? t("schedule.empty")
              : `${t("schedule.unscheduled")}${status.next ? "" : ` · ${t("schedule.noUpcoming")}`}`}
          </p>
        )}
        {weeks.map((week) => {
          const tag = tagFor(week.weekOf);
          return (
            <section
              key={week.weekOf}
              className={`${styles.week} ${tag ? styles.current : ""}`}
            >
              <header className={styles.date}>
                <h2>{format.format(new Date(`${week.weekOf}T00:00:00Z`))}</h2>
                {tag && <span className={styles.tag}>{tag}</span>}
              </header>
              <div className={styles.tracks}>
                {TRACKS.map((track) => {
                  const entry = week.entries.find((item) => item.track === track);
                  return (
                    <div key={track} className={styles.track}>
                      <p className={styles.trackLabel}>
                        {t("schedule.track", { track })}
                      </p>
                      {entry ? (
                        <>
                          <h3>{getPresenter(entry).name[language]}</h3>
                          <p>
                            {entry.paper.link ? (
                              <a
                                href={entry.paper.link}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {entry.paper.title}
                              </a>
                            ) : (
                              entry.paper.title
                            )}
                          </p>
                          {entry.paper.venue && (
                            <p className={styles.muted}>{entry.paper.venue}</p>
                          )}
                        </>
                      ) : (
                        <p className={styles.muted}>{t("schedule.trackUnscheduled")}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

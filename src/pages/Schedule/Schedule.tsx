import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content, getPresenter } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { scheduleWindow, TRACKS } from "../../utils/week";
import styles from "./Schedule.module.css";

const cancelledWeeks = content.cancelledMeetings.map((item) => item.weekOf);

/*
 * Weekly paper talks (every Monday): last week, this week and the next three,
 * oldest first. The window is worked out in the visitor's browser, so it moves
 * on by itself each Monday; the talks' dates come from schedule.yaml's order.
 * This week is on navy; a cancelled meeting says so instead of listing talks.
 */
export default function Schedule() {
  const { t } = useTranslation();
  const language = useLanguage();
  const weeks = scheduleWindow(content.schedule, cancelledWeeks);
  const format = new Intl.DateTimeFormat(language === "zh" ? "zh-TW" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  });

  return (
    <>
      <PageHeading pageId="schedule" />
      <div className={`container ${styles.weeks}`}>
        {weeks.map((week) => {
          const reason = content.cancelledMeetings.find(
            (item) => item.weekOf === week.weekOf,
          )?.reason;
          return (
            <section
              key={week.weekOf}
              className={[
                styles.week,
                week.offset === 0 ? styles.current : "",
                week.offset < 0 ? styles.past : "",
                week.cancelled ? styles.off : "",
              ].join(" ")}
            >
              <header className={styles.date}>
                <h2>{format.format(new Date(`${week.weekOf}T00:00:00Z`))}</h2>
                <span className={styles.tag}>
                  {t(`schedule.offset.${week.offset}`)}
                </span>
              </header>
              {week.cancelled ? (
                <p className={styles.cancelled}>
                  {reason ? reason[language] : t("schedule.cancelled")}
                </p>
              ) : (
                <div className={styles.tracks}>
                  {TRACKS.map((track) => {
                    const entry = week.entries.find((item) => item.track === track);
                    return (
                      <div key={track} className={styles.track}>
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
                          <p className={styles.muted}>
                            {t("schedule.trackUnscheduled")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

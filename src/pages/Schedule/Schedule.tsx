import { Fragment, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { content, getPresenter } from "../../content/loadContent";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHeading from "../../components/PageHeading/PageHeading";
import { useLanguage } from "../../i18n/useLanguage";
import { getInitials } from "../../utils/text";
import {
  groupByWeek,
  scheduleStatus,
  TRACKS,
  type ScheduleWeek,
} from "../../utils/week";
import styles from "./Schedule.module.css";

export default function Schedule() {
  const { t } = useTranslation();
  const language = useLanguage();
  const locale = language === "zh" ? "zh-TW" : "en-US";

  const weeks = useMemo(() => groupByWeek(content.schedule), []);
  const status = scheduleStatus(content.schedule);
  const highlighted: ScheduleWeek | null =
    status.kind === "scheduled"
      ? { weekOf: status.weekOf, entries: status.entries }
      : status.kind === "unscheduled"
        ? status.next
        : null;

  const monthFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }),
    [locale],
  );
  const upNextDateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        weekday: "short",
      }),
    [locale],
  );

  return (
    <>
      <PageHeading pageId="schedule" />
      <section className={`container ${styles.section}`}>
        <div className={styles.upNext}>
          <p className="label">
            {status.kind === "unscheduled" && status.next
              ? t("schedule.upNext")
              : t("schedule.thisWeek")}
          </p>
          {status.kind === "empty" && <p>{t("schedule.empty")}</p>}
          {status.kind === "unscheduled" && (
            <p>
              {t("schedule.unscheduled")}
              {!status.next && ` · ${t("schedule.noUpcoming")}`}
            </p>
          )}
          {highlighted && (
            <>
              <p className={styles.upNextDate}>
                {upNextDateFormatter.format(new Date(`${highlighted.weekOf}T12:00:00`))}
              </p>
              <div className={styles.upNextGrid}>
                {TRACKS.map((track) => {
                  const entry = highlighted.entries.find(
                    (item) => item.track === track,
                  );
                  const trackClass = track === "A" ? styles.a : styles.b;
                  if (!entry) {
                    return (
                      <div key={track} className={`${styles.upNextSlot} ${trackClass}`}>
                        <div>
                          <h3>{track}</h3>
                          <p className={styles.paperLine}>
                            {t("schedule.trackUnscheduled")}
                          </p>
                        </div>
                      </div>
                    );
                  }
                  const presenter = getPresenter(entry);
                  return (
                    <div
                      key={entry.id}
                      className={`${styles.upNextSlot} ${trackClass}`}
                    >
                      <div className={styles.avatar} aria-hidden="true">
                        {getInitials(presenter.name.en)}
                      </div>
                      <div>
                        <h3>{presenter.name[language]}</h3>
                        <p className={styles.paperLine}>
                          {entry.paper.title}
                          {entry.paper.venue && ` · ${entry.paper.venue}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className={styles.table}>
          {weeks.map((week, index) => {
            const date = new Date(`${week.weekOf}T12:00:00`);
            const previousDate =
              index > 0 ? new Date(`${weeks[index - 1].weekOf}T12:00:00`) : null;
            const isNewMonth =
              !previousDate ||
              previousDate.getMonth() !== date.getMonth() ||
              previousDate.getFullYear() !== date.getFullYear();
            const shortDate = `${String(date.getMonth() + 1).padStart(2, "0")}.${String(
              date.getDate(),
            ).padStart(2, "0")}`;

            return (
              <Fragment key={week.weekOf}>
                {isNewMonth && (
                  <p className={`label ${styles.monthDivider}`}>
                    {monthFormatter.format(date)}
                  </p>
                )}
                {week.weekOf === status.weekOf && (
                  <div className={styles.todayMarker}>
                    <span>{t("schedule.thisWeek")}</span>
                  </div>
                )}
                <div
                  className={`${styles.row} ${
                    week.weekOf === highlighted?.weekOf ? styles.active : ""
                  }`}
                >
                  <div className={styles.rowDate}>{shortDate}</div>
                  {week.entries.map((entry) => {
                    const presenter = getPresenter(entry);
                    return (
                      <div
                        key={entry.id}
                        className={`${styles.slot} ${
                          entry.track === "A" ? styles.a : styles.b
                        }`}
                      >
                        <div className={styles.slotAvatar} aria-hidden="true">
                          {getInitials(presenter.name.en)}
                        </div>
                        <div className={styles.slotBody}>
                          <strong>{presenter.name[language]}</strong>
                          <span>
                            {entry.paper.title}
                            {entry.paper.venue && ` · ${entry.paper.venue}`}
                          </span>
                        </div>
                        {entry.paper.link && (
                          <a
                            href={entry.paper.link}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={entry.paper.title}
                            className={styles.slotLink}
                          >
                            <ArrowIcon external />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Fragment>
            );
          })}
        </div>
      </section>
    </>
  );
}

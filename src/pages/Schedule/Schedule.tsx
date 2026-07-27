import { Fragment, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { content, getPresenter } from "../../content/loadContent";
import type { ScheduleEntry } from "../../content/schema";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import Reveal from "../../components/Reveal/Reveal";
import { useLanguage } from "../../i18n/useLanguage";
import { getInitials } from "../../utils/text";
import styles from "./Schedule.module.css";

type WeekGroup = {
  weekOf: string;
  entries: ScheduleEntry[];
};

export default function Schedule() {
  const { t } = useTranslation();
  const language = useLanguage();
  const locale = language === "zh" ? "zh-TW" : "en-US";

  const weeks = useMemo(
    () =>
      content.schedule.reduce<WeekGroup[]>((groups, entry) => {
        const current = groups.at(-1);
        if (current?.weekOf === entry.weekOf) {
          current.entries.push(entry);
        } else {
          groups.push({ weekOf: entry.weekOf, entries: [entry] });
        }
        return groups;
      }, []),
    [],
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upNextIndex = (() => {
    const index = weeks.findIndex(
      (week) => new Date(`${week.weekOf}T00:00:00`) >= today,
    );
    return index === -1 ? weeks.length - 1 : index;
  })();
  const upNextWeek = weeks[upNextIndex] as WeekGroup | undefined;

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
      <section className={styles.pageHeading}>
        <div className="container">
          <Reveal>
            <h1>{t("schedule.title")}</h1>
          </Reveal>
        </div>
      </section>
      <section className={`container ${styles.section}`}>
        {upNextWeek && (
          <Reveal>
            <div className={styles.upNext}>
              <p className="eyebrow">{t("schedule.upNext")}</p>
              <p className={styles.upNextDate}>
                {upNextDateFormatter.format(new Date(`${upNextWeek.weekOf}T12:00:00`))}
              </p>
              <div className={styles.upNextGrid}>
                {upNextWeek.entries.map((entry) => {
                  const presenter = getPresenter(entry);
                  return (
                    <div
                      key={entry.id}
                      className={`${styles.upNextSlot} ${
                        entry.track === "A" ? styles.a : styles.b
                      }`}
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
            </div>
          </Reveal>
        )}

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
                  <p className={`eyebrow ${styles.monthDivider}`}>
                    {monthFormatter.format(date)}
                  </p>
                )}
                {index === upNextIndex && (
                  <div className={styles.todayMarker}>
                    <span>{t("schedule.thisWeek")}</span>
                  </div>
                )}
                <Reveal>
                  <div
                    className={`${styles.row} ${
                      index === upNextIndex ? styles.active : ""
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
                </Reveal>
              </Fragment>
            );
          })}
        </div>
        <p className="sample-note">{t("schedule.sampleNote")}</p>
      </section>
    </>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { Person, Publication } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { asset } from "../../utils/asset";
import {
  isFanfareMuted,
  playEpicFanfare,
  setFanfareMuted,
} from "../../utils/epicFanfare";
import ViewAll from "../../components/ViewAll/ViewAll";
import NotFound from "../NotFound/NotFound";
import SantaHat from "../../easterEggs/SantaHat";
import { isChristmasSeason } from "../../easterEggs/season";
import styles from "./Professor.module.css";

/* "Huei-Yung Lin" → "H. Y. Lin", the form used in author lists. */
function initialsName(person: Person): string {
  const parts = person.name.en.trim().split(/\s+/);
  const family = parts.pop() ?? "";
  const initials = parts
    .flatMap((part) => part.split("-"))
    .map((given) => `${given[0]}.`)
    .join(" ");
  return `${initials} ${family}`.trim();
}

/*
 * /people/:personId — the professor's own page (role "pi" only): profile,
 * teaching, academic service and the full publication list. Teaching,
 * service and publications come from content/professor.yaml; every section
 * appears only when it has content.
 */
export default function Professor() {
  const { personId } = useParams();
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const person = content.people.find(({ id }) => id === personId);
  const isProfessor = person?.role === "pi";
  const [muted, setMuted] = useState(isFanfareMuted);

  // A grand entrance (see utils/epicFanfare.ts).
  useEffect(() => {
    if (isProfessor) playEpicFanfare();
  }, [isProfessor, personId]);

  if (!person || !isProfessor) return <NotFound />;

  const { teaching, service } = content.professor;
  const papers = content.publications.filter((item) => item.type === "paper");
  const patents = content.publications.filter((item) => item.type === "patent");
  const otherLanguage = language === "zh" ? "en" : "zh";
  const authorName = person.authorName ?? initialsName(person);
  const students = content.people.filter(
    (member) => member.role !== "pi" && member.role !== "alumni",
  ).length;
  const alumni = content.people.filter((member) => member.role === "alumni").length;

  const hasTeaching = teaching.undergraduate.length + teaching.graduate.length > 0;
  const hasService = service.organizing.length + service.editorialBoard.length > 0;
  const works = [
    { id: "journals", items: papers.filter((item) => item.kind === "journal") },
    { id: "conferences", items: papers.filter((item) => item.kind === "conference") },
    { id: "bookChapters", items: papers.filter((item) => item.kind === "book") },
  ].filter(({ items }) => items.length > 0);
  // Patents by where they were granted: US first, then Taiwan (ROC).
  const patentGroups = [
    { id: "usPatents", items: patents.filter((item) => item.country !== "tw") },
    { id: "twPatents", items: patents.filter((item) => item.country === "tw") },
  ].filter(({ items }) => items.length > 0);
  const hasWorks = works.length > 0 || patents.length > 0;

  const toc = [
    { id: "about", show: Boolean(person.bio) },
    { id: "background", show: person.experience.length + person.education.length > 0 },
    { id: "works", show: hasWorks },
    { id: "service", show: hasService },
    { id: "teaching", show: hasTeaching },
  ].filter(({ show }) => show);

  return (
    <>
      <section className={styles.hero}>
        <div className={`container ${styles.back}`}>
          <Link to={localizedPath("/people")}>
            ← {content.site.nav.find((item) => item.id === "people")?.label[language]}
          </Link>
          <button
            type="button"
            className={styles.sound}
            aria-pressed={!muted}
            title={muted ? t("profile.soundOn") : t("profile.soundReplay")}
            onClick={() => {
              if (muted) {
                setFanfareMuted(false);
                setMuted(false);
              }
              playEpicFanfare();
            }}
          >
            <span aria-hidden="true">🔊</span>
            {muted ? t("profile.soundOn") : t("profile.soundReplay")}
          </button>
          {!muted && (
            <button
              type="button"
              className={styles.sound}
              onClick={() => {
                setFanfareMuted(true);
                setMuted(true);
              }}
            >
              <span aria-hidden="true">🔇</span>
              {t("profile.soundOff")}
            </button>
          )}
        </div>
        <div className={`container ${styles.heroInner}`}>
          {person.photo && (
            <span className={styles.photoFrame}>
              <img className={styles.photo} src={asset(person.photo)} alt="" />
              {isChristmasSeason() && <SantaHat />}
            </span>
          )}
          <div>
            <p className="eyebrow">{t("people.role.pi")}</p>
            <h1>
              {person.name[language]}
              {person.name[otherLanguage] !== person.name[language] && (
                <span className={styles.alt}>{person.name[otherLanguage]}</span>
              )}
            </h1>
            {person.title && <p className={styles.title}>{person.title[language]}</p>}
            <div className={styles.actions}>
              <Link className="button" to={localizedPath("/join")}>
                {t("profile.contact")}
              </Link>
              {person.links?.scholar && (
                <a
                  className={`button ${styles.ghost}`}
                  href={person.links.scholar}
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Scholar ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className={`container ${styles.layout}`}>
        <div className={styles.main}>
          {person.bio && (
            <section id="about" className={styles.section}>
              <h2>{t("profile.about")}</h2>
              <p className={styles.bio}>{person.bio[language]}</p>
            </section>
          )}

          {person.experience.length + person.education.length > 0 && (
            <section id="background" className={`${styles.section} ${styles.twoCols}`}>
              {person.experience.length > 0 && (
                <div>
                  <h2>{t("profile.experience")}</h2>
                  <Timeline items={person.experience} />
                </div>
              )}
              {person.education.length > 0 && (
                <div>
                  <h2>{t("profile.education")}</h2>
                  <Timeline items={person.education} />
                </div>
              )}
            </section>
          )}

          {hasWorks && (
            <section id="works" className={styles.section}>
              <h2>{t("profile.works")}</h2>
              <dl className={styles.tiles}>
                {works.map(({ id, items }) => (
                  <div key={id}>
                    <dt>{t(`profile.${id}`)}</dt>
                    <dd>{items.length}</dd>
                  </div>
                ))}
                {patentGroups.map(({ id, items }) => (
                  <div key={id}>
                    <dt>{t(`profile.${id}`)}</dt>
                    <dd>{items.length}</dd>
                  </div>
                ))}
              </dl>

              {works.map(({ id, items }) => (
                <details key={id} className={styles.works}>
                  <summary>
                    {t(`profile.${id}`)}
                    <span className={styles.count}>{items.length}</span>
                  </summary>
                  <ol className={styles.workList}>
                    {items.map((item) => (
                      <WorkItem key={item.id} item={item} highlight={[authorName]} />
                    ))}
                  </ol>
                </details>
              ))}

              {patentGroups.map(({ id, items }) => (
                <details key={id} className={styles.works}>
                  <summary>
                    {t(`profile.${id}`)}
                    <span className={styles.count}>{items.length}</span>
                  </summary>
                  <ol className={styles.workList}>
                    {items.map((patent) => (
                      <WorkItem
                        key={patent.id}
                        item={patent}
                        highlight={[authorName, person.name.zh]}
                      />
                    ))}
                  </ol>
                </details>
              ))}

              <ViewAll
                to={localizedPath("/publications")}
                label={t("profile.toPublications", {
                  page: content.site.nav.find((item) => item.id === "publications")
                    ?.label[language],
                })}
              />
            </section>
          )}

          {hasService && (
            <section id="service" className={styles.section}>
              <h2>{t("profile.service")}</h2>
              <div className={styles.serviceGroups}>
                {service.organizing.length > 0 && (
                  <div className={styles.card}>
                    <h3>{t("profile.organizing")}</h3>
                    <ul className={styles.roles}>
                      {service.organizing.map((item) => (
                        <li key={`${item.event}-${item.role.en}`}>
                          <span className={styles.event}>{item.event}</span>
                          <span className={styles.role}>{item.role[language]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {service.editorialBoard.length > 0 && (
                  <div className={styles.card}>
                    <h3>{t("profile.editorialBoard")}</h3>
                    <YearsList items={service.editorialBoard} />
                  </div>
                )}
              </div>
            </section>
          )}

          {hasTeaching && (
            <section id="teaching" className={styles.section}>
              <h2>{t("profile.teaching")}</h2>
              <div className={styles.twoCols}>
                {(["undergraduate", "graduate"] as const).map(
                  (level) =>
                    teaching[level].length > 0 && (
                      <div key={level} className={styles.card}>
                        <h3>{t(`profile.${level}`)}</h3>
                        <ul className={styles.courses}>
                          {teaching[level].map((course) => (
                            <li key={course.en}>
                              {course[language]}
                              {language === "zh" && (
                                <span className={styles.courseEn}>{course.en}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ),
                )}
              </div>
            </section>
          )}
        </div>

        <aside className={styles.side}>
          {toc.length > 1 && (
            <nav className={styles.card} aria-label={t("profile.onThisPage")}>
              <h2>{t("profile.onThisPage")}</h2>
              <ul className={styles.toc}>
                {toc.map(({ id }) => (
                  <li key={id}>
                    <a className={styles.tocLink} href={`#${id}`}>
                      {t(`profile.${id}`)}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {person.interests.length > 0 && (
            <section className={styles.card}>
              <h2>{t("profile.interests")}</h2>
              <ul className={styles.tags}>
                {person.interests.map((interest) => (
                  <li key={interest.en}>{interest[language]}</li>
                ))}
              </ul>
            </section>
          )}

          <section className={styles.card}>
            <h2>{t("profile.areas")}</h2>
            <ul className={styles.areas}>
              {content.site.researchAreas.map((area) => (
                <li key={area.id} className={`accent-${area.accent}`}>
                  <Link
                    className={styles.areaLink}
                    to={localizedPath(`/research/${area.id}`)}
                  >
                    <span className={styles.number}>{area.number}</span>
                    {area.title[language]}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.card}>
            <h2>{t("profile.students")}</h2>
            <dl className={styles.counts}>
              <div>
                <dt>{t("profile.current")}</dt>
                <dd>{students}</dd>
              </div>
              <div>
                <dt>{t("profile.alumni")}</dt>
                <dd>{alumni}</dd>
              </div>
            </dl>
            <Link className={styles.more} to={localizedPath("/people")}>
              {t("home.meetEveryone")} →
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}

/* Experience / education. A period ending in "–" is still running. */
function Timeline({ items }: { items: Person["experience"] }) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <ol className={styles.timeline}>
      {items.map((item) => (
        <li key={`${item.period}-${item.text.en}`}>
          <p className={styles.period}>
            {item.period.trim().endsWith("–")
              ? `${item.period.trim()} ${t("projectsPage.ongoing")}`
              : item.period}
          </p>
          <p>{item.text[language]}</p>
        </li>
      ))}
    </ol>
  );
}

function YearsList({
  items,
}: {
  items: { event: string; years: (number | string)[] }[];
}) {
  const { t } = useTranslation();
  return (
    <ul className={styles.yearsList}>
      {items.map((item) => (
        <li key={item.event}>
          <span className={styles.event}>{item.event}</span>
          <span className={styles.years}>
            {item.years.map((year) => (
              <span key={year}>
                {typeof year === "string"
                  ? year.replace("present", t("profile.present"))
                  : year}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* One publication; the professor's own name (in any of the given forms) is set in bold. */
function WorkItem({ item, highlight }: { item: Publication; highlight: string[] }) {
  return (
    <li>
      <p className={styles.workTitle}>{item.title}</p>
      <p className={styles.workAuthors}>
        {item.authors.map((author, index) => (
          <span key={`${author}-${index}`}>
            {index > 0 && ", "}
            {highlight.includes(author) ? <strong>{author}</strong> : author}
          </span>
        ))}
      </p>
      <p className={styles.workSource}>
        {item.venue}
        {/* Taiwan patents already give the (ROC) year in the venue. */}
        {item.type === "patent" &&
          item.country !== "tw" &&
          item.year &&
          `, ${item.year}`}
      </p>
    </li>
  );
}

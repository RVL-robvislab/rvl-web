import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { Publication } from "../../content/schema";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHero from "../../components/PageHero/PageHero";
import Reveal from "../../components/Reveal/Reveal";
import styles from "./Publications.module.css";

const linkLabelKeys = {
  pdf: "publications.paper",
  doi: "publications.doi",
  code: "publications.code",
} as const;

function PublicationLinks({ publication }: { publication: Publication }) {
  const { t } = useTranslation();
  if (!publication.links) return null;

  return (
    <div className={styles.links}>
      {Object.entries(publication.links).map(([key, url]) => (
        <a key={key} href={url} target="_blank" rel="noreferrer">
          {t(linkLabelKeys[key as keyof typeof linkLabelKeys])} <ArrowIcon external />
        </a>
      ))}
    </div>
  );
}

export default function Publications() {
  const { t } = useTranslation();
  const years = useMemo(
    () => [...new Set(content.publications.map((item) => item.year))],
    [],
  );
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const publications = useMemo(
    () =>
      selectedYear === "all"
        ? content.publications
        : content.publications.filter((item) => item.year === selectedYear),
    [selectedYear],
  );

  return (
    <>
      <PageHero eyebrow={t("publications.eyebrow")} title={t("publications.title")} />
      <section className={`section container ${styles.section}`}>
        <Reveal>
          <div className={styles.filterHeader}>
            <p className="eyebrow">{t("publications.filter")}</p>
            <div className={styles.filters}>
              <button
                type="button"
                className={selectedYear === "all" ? styles.active : undefined}
                onClick={() => setSelectedYear("all")}
              >
                {t("publications.all")}
              </button>
              {years.map((year) => (
                <button
                  key={year}
                  type="button"
                  className={selectedYear === year ? styles.active : undefined}
                  onClick={() => setSelectedYear(year)}
                >
                  {year}
                </button>
              ))}
            </div>
          </div>
        </Reveal>
        <div className={styles.list}>
          {publications.map((publication, index) => (
            <Reveal key={publication.id}>
              <article className={styles.publication}>
                <div className={styles.index}>{String(index + 1).padStart(2, "0")}</div>
                <div className={styles.main}>
                  <div className={styles.tags}>
                    <span>
                      {publication.venue} · {publication.year}
                    </span>
                    {publication.featured && <em>{t("publications.featured")}</em>}
                  </div>
                  <h2>{publication.title}</h2>
                  <p>{publication.authors.join(", ")}</p>
                  <div className={styles.bottom}>
                    <ul>
                      {publication.tags.map((tag) => (
                        <li key={tag}>{tag}</li>
                      ))}
                    </ul>
                    <PublicationLinks publication={publication} />
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        <p className="sample-note">{t("publications.sampleNote")}</p>
      </section>
    </>
  );
}

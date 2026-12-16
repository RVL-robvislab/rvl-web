import { useState } from "react";
import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import type { Publication } from "../../content/schema";
import styles from "./Publications.module.css";

const linkLabels = { pdf: "PDF", doi: "DOI", code: "Code" } as const;
const categories = ["journal", "conference", "book", "patent", "thesis"] as const;
type Category = (typeof categories)[number];
type Filter = "all" | Category;

const categoryOf = (item: Publication): Category =>
  item.type === "patent" ? "patent" : item.kind;

/*
 * Papers, patents and supervised theses by year. Each item carries a colour
 * tag — journal (blue), conference (teal), book chapter (violet), patent
 * (amber), thesis (rose) — and the tags at the top double as a filter.
 */
export default function Publications() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const items = content.publications.filter(
    (item) => filter === "all" || categoryOf(item) === filter,
  );
  // Years newest first; items without a year come last.
  const years = [...new Set(items.map((item) => item.year))];
  const count = (type: Filter) =>
    type === "all"
      ? content.publications.length
      : content.publications.filter((item) => categoryOf(item) === type).length;

  return (
    <>
      <PageHeading pageId="publications" />
      <div className="container">
        {content.publications.length > 0 && (
          <div
            className={styles.filters}
            role="group"
            aria-label={t("publications.filter")}
          >
            {(["all", ...categories] as Filter[])
              .filter((type) => count(type) > 0)
              .map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`${styles.filter} ${styles[`tag_${type}`]}`}
                  aria-pressed={filter === type}
                  onClick={() => setFilter(type)}
                >
                  {t(`publications.type.${type}`)}
                  <span className={styles.count}>{count(type)}</span>
                </button>
              ))}
          </div>
        )}
      </div>
      <div className={`container ${styles.years}`}>
        {years.length === 0 && (
          <p className={styles.empty}>{t("publications.empty")}</p>
        )}
        {years.map((year) => (
          <section key={year ?? "undated"} className={styles.year}>
            <h2>{year ?? t("publications.undated")}</h2>
            <div className={styles.list}>
              {items
                .filter((item) => item.year === year)
                .map((paper) => {
                  const category = categoryOf(paper);
                  const links = Object.entries(paper.links ?? {}) as [
                    keyof typeof linkLabels,
                    string,
                  ][];
                  return (
                    <article
                      key={paper.id}
                      className={`${styles.paper} ${styles[`item_${category}`]}`}
                    >
                      <p className={styles.meta}>
                        <span className={`${styles.tag} ${styles[`tag_${category}`]}`}>
                          {paper.kind === "thesis"
                            ? t(
                                paper.degree === "phd"
                                  ? "publications.type.phdThesis"
                                  : "publications.type.masterThesis",
                              )
                            : t(`publications.type.${category}`)}
                        </span>
                      </p>
                      <h3>{paper.title}</h3>
                      <p className={styles.authors}>{paper.authors.join(", ")}</p>
                      <p className={styles.venue}>{paper.venue}</p>
                      {links.length > 0 && (
                        <p className={styles.links}>
                          {links.map(([key, url]) => (
                            <a
                              key={key}
                              className={styles.link}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {linkLabels[key]}
                            </a>
                          ))}
                        </p>
                      )}
                    </article>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

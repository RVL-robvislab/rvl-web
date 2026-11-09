import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import styles from "./Publications.module.css";

const years = [...new Set(content.publications.map((item) => item.year))];
const linkLabels = { pdf: "PDF", doi: "DOI", code: "Code" } as const;

export default function Publications() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeading pageId="publications" />
      <div className={`container ${styles.years}`}>
        {years.length === 0 && (
          <p className={styles.empty}>{t("publications.empty")}</p>
        )}
        {years.map((year) => (
          <section key={year} className={styles.year}>
            <h2>{year}</h2>
            <div className={styles.list}>
              {content.publications
                .filter((item) => item.year === year)
                .map((paper) => {
                  const links = Object.entries(paper.links ?? {}) as [
                    keyof typeof linkLabels,
                    string,
                  ][];
                  return (
                    <article key={paper.id} className={`reveal ${styles.paper}`}>
                      <p className={styles.venue}>{paper.venue}</p>
                      <h3>{paper.title}</h3>
                      <p className={styles.authors}>{paper.authors.join(", ")}</p>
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

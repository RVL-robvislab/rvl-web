import { Fragment, type ReactNode } from "react";
import { content, getPresenter } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import type { Language } from "../../i18n/language";
import styles from "./SiteIndex.module.css";

function sectionItems(id: string, language: Language): ReactNode {
  switch (id) {
    case "research":
      return content.site.researchAreas.map((area) => (
        <li key={area.id}>
          <strong>{area.title[language]}</strong>
          <span>{area.topics.join(" · ")}</span>
        </li>
      ));
    case "people":
      return content.people.map((person) => (
        <li key={person.id}>
          <strong>{person.name[language]}</strong>
          <span>{person.title[language]}</span>
        </li>
      ));
    case "publications":
      return content.publications.map((publication) => (
        <li key={publication.id}>
          <strong>{publication.title}</strong>
          <span>
            {publication.authors.join(", ")} · {publication.venue} {publication.year}
          </span>
        </li>
      ));
    case "datasets":
      return content.datasets.map((dataset) => (
        <li key={dataset.id}>
          <strong>{dataset.name}</strong>
          <span>{dataset.fullName}</span>
        </li>
      ));
    case "schedule":
      return content.schedule.map((entry) => (
        <li key={entry.id}>
          <strong>
            {entry.weekOf} / {getPresenter(entry).name[language]}
          </strong>
          <span>{entry.paper.title}</span>
        </li>
      ));
    case "join":
      return (
        <Fragment>
          <li>
            <strong>{content.site.contact.email}</strong>
            <span>{content.site.contact.address[language]}</span>
          </li>
          <li>
            <strong>{content.site.contact.phone}</strong>
            <span>{content.site.social.map((item) => item.label).join(" · ")}</span>
          </li>
        </Fragment>
      );
    default:
      return null;
  }
}

export default function SiteIndex() {
  const language = useLanguage();

  return (
    <div className={`container ${styles.index}`}>
      <header>
        <p>RVL / INDEX</p>
        <h1>{content.site.affiliation[language]}</h1>
      </header>
      {content.site.nav
        .filter((item) => item.id !== "home")
        .map((item) => (
          <section key={item.id}>
            <h2>{item.label[language]}</h2>
            <ol>{sectionItems(item.id, language)}</ol>
          </section>
        ))}
    </div>
  );
}

import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import ResearchCard from "../../components/ResearchCard/ResearchCard";
import { content } from "../../content/loadContent";
import styles from "./Research.module.css";

export default function Research() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeading pageId="research" />
      <section className="section container">
        <p className="label">{t("research.focus")}</p>
        <div className={styles.areas}>
          {content.site.researchAreas.map((area) => (
            <div id={area.id} key={area.id} className={styles.area}>
              <ResearchCard area={area} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

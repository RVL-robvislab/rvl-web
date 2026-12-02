import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import DetailPage from "../../components/DetailPage/DetailPage";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { asset } from "../../utils/asset";
import NotFound from "../NotFound/NotFound";

/* /projects/:projectId — one research project in full. */
export default function ProjectDetail() {
  const { projectId } = useParams();
  const { t } = useTranslation();
  const language = useLanguage();
  const project = content.projects.find(({ id }) => id === projectId);

  if (!project) return <NotFound />;

  const area = content.site.researchAreas.find(({ id }) => id === project.area);
  const { media } = project;

  return (
    <DetailPage
      accent={area?.accent ?? "blue"}
      backTo="projects"
      eyebrow={area?.title[language]}
      title={project.title[language]}
      lead={project.summary[language]}
      media={
        media?.video ? (
          <video
            controls
            playsInline
            preload="none"
            poster={media.poster && asset(media.poster)}
            aria-label={media.alt[language]}
          >
            <source src={asset(media.video)} />
          </video>
        ) : media?.image ? (
          <img src={asset(media.image)} alt={media.alt[language]} />
        ) : undefined
      }
      body={project.body}
      members={project.members}
      publications={project.publications}
      footer={
        project.link && (
          <a className="button" href={project.link} target="_blank" rel="noreferrer">
            {t("projects.open")} ↗
          </a>
        )
      }
    />
  );
}

import { useParams } from "react-router-dom";
import DetailPage from "../../components/DetailPage/DetailPage";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import NotFound from "../NotFound/NotFound";

/* /research/:areaId — one research area in full, with its projects. */
export default function ResearchDetail() {
  const { areaId } = useParams();
  const language = useLanguage();
  const area = content.site.researchAreas.find(({ id }) => id === areaId);

  if (!area) return <NotFound />;

  return (
    <DetailPage
      accent={area.accent}
      backTo="research"
      eyebrow={area.number}
      title={area.title[language]}
      lead={area.summary?.[language]}
      body={area.body}
      topics={area.topics}
      works={area.works}
      projects={content.projects.filter((project) => project.area === area.id)}
      members={area.members}
      publications={area.publications}
    />
  );
}

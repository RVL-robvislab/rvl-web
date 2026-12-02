import { Navigate, useLocation } from "react-router-dom";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";

/*
 * The research areas and projects are listed on the home page; each has its own
 * detail page (/research/:areaId, /projects/:projectId). The bare list URLs
 * keep working by jumping to the matching home section.
 */
export default function Research({
  section = "research",
}: {
  section?: "research" | "projects";
}) {
  const { hash } = useLocation();
  const localizedPath = useLocalizedPath();
  return <Navigate replace to={`${localizedPath("/")}${hash || `#${section}`}`} />;
}

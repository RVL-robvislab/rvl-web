import { Navigate, useLocation } from "react-router-dom";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";

/** Plan B tells the research story on the home page; keep /research(#area) links working. */
export default function Research() {
  const { hash } = useLocation();
  const localizedPath = useLocalizedPath();
  return <Navigate replace to={`${localizedPath("/")}${hash || "#research"}`} />;
}

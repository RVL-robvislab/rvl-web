import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Layout from "./components/Layout/Layout";
import DatasetDetail from "./pages/DatasetDetail/DatasetDetail";
import Datasets from "./pages/Datasets/Datasets";
import Home from "./pages/Home/Home";
import Join from "./pages/Join/Join";
import NotFound from "./pages/NotFound/NotFound";
import People from "./pages/People/People";
import Professor from "./pages/Professor/Professor";
import Publications from "./pages/Publications/Publications";
import ProjectDetail from "./pages/ProjectDetail/ProjectDetail";
import Projects from "./pages/Projects/Projects";
import ResearchAreas from "./pages/ResearchAreas/ResearchAreas";
import ResearchDetail from "./pages/ResearchDetail/ResearchDetail";
import Schedule from "./pages/Schedule/Schedule";
import LanguageRoute, { Alias, LanguageRedirect } from "./i18n/LanguageRoute";

const router = createBrowserRouter(
  [
    { path: "/", element: <LanguageRedirect /> },
    // Short link to the professor's page: robvislab.org/hueiyung
    { path: "hueiyung", element: <Alias to="/people/huei-yung-lin" /> },
    {
      path: ":lang",
      element: <LanguageRoute />,
      children: [
        {
          element: <Layout />,
          children: [
            { index: true, element: <Home /> },
            { path: "research", element: <ResearchAreas /> },
            { path: "research/:areaId", element: <ResearchDetail /> },
            { path: "projects", element: <Projects /> },
            { path: "projects/:projectId", element: <ProjectDetail /> },
            { path: "people", element: <People /> },
            { path: "people/:personId", element: <Professor /> },
            { path: "publications", element: <Publications /> },
            { path: "datasets", element: <Datasets /> },
            { path: "datasets/:datasetId", element: <DatasetDetail /> },
            { path: "schedule", element: <Schedule /> },
            { path: "join", element: <Join /> },
            { path: "*", element: <NotFound /> },
          ],
        },
      ],
    },
    { path: "*", element: <LanguageRoute /> },
  ],
  // Router paths are relative to the deploy base ("/a/" → "/a").
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") },
);

export default function App() {
  return <RouterProvider router={router} />;
}

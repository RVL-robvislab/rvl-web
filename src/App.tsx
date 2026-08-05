import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Layout from "./components/Layout/Layout";
import DatasetDetail from "./pages/DatasetDetail/DatasetDetail";
import Datasets from "./pages/Datasets/Datasets";
import Home from "./pages/Home/Home";
import Join from "./pages/Join/Join";
import NotFound from "./pages/NotFound/NotFound";
import People from "./pages/People/People";
import Publications from "./pages/Publications/Publications";
import Research from "./pages/Research/Research";
import Schedule from "./pages/Schedule/Schedule";
import LanguageRoute, { LanguageRedirect } from "./i18n/LanguageRoute";
import SiteIndex from "./pages/SiteIndex/SiteIndex";

const router = createBrowserRouter([
  { path: "/", element: <LanguageRedirect /> },
  {
    path: ":lang",
    element: <LanguageRoute />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <Home /> },
          { path: "research", element: <Research /> },
          { path: "people", element: <People /> },
          { path: "publications", element: <Publications /> },
          { path: "datasets", element: <Datasets /> },
          { path: "datasets/:datasetId", element: <DatasetDetail /> },
          { path: "schedule", element: <Schedule /> },
          { path: "join", element: <Join /> },
          { path: "index", element: <SiteIndex /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
  { path: "*", element: <LanguageRoute /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

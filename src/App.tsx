import { Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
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

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="research" element={<Research />} />
          <Route path="people" element={<People />} />
          <Route path="publications" element={<Publications />} />
          <Route path="datasets" element={<Datasets />} />
          <Route path="datasets/:datasetId" element={<DatasetDetail />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="join" element={<Join />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}

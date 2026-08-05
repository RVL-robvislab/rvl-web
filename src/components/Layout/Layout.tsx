import { useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { usePageOrder } from "../../hooks/usePageOrder";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useSwipeNavigate } from "../../hooks/useSwipeNavigate";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { supportsViewTransitions } from "../../utils/viewTransitions";
import Footer from "../Footer/Footer";
import Header from "../Header/Header";
import PageNav from "../PageNav/PageNav";

export default function Layout() {
  const location = useLocation();
  const localizedPath = useLocalizedPath();
  const reducedMotion = useReducedMotion();
  const mainRef = useRef<HTMLElement>(null);
  const { current, previous, next, direction } = usePageOrder();
  const previousPath = previous ? localizedPath(previous.route) : null;
  const nextPath = next ? localizedPath(next.route) : null;

  useSwipeNavigate(mainRef, { previousPath, nextPath, reducedMotion });

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  useLayoutEffect(() => {
    document.documentElement.dataset.pageDirection = String(direction);
    document.documentElement.dataset.viewTransitions = String(
      supportsViewTransitions(),
    );
  }, [direction, location.key]);

  return (
    <>
      <Header />
      <main
        id="main-content"
        key={location.pathname}
        ref={mainRef}
        data-direction={direction}
        data-ordered={current ? "true" : "false"}
      >
        <Outlet />
        {current && <PageNav />}
      </main>
      <Footer />
    </>
  );
}

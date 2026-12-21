import { lazy, Suspense, useLayoutEffect } from "react";
import { isChristmasSeason } from "../../easterEggs/season";
import { Outlet, useLocation } from "react-router-dom";
import Footer from "../Footer/Footer";
import Header from "../Header/Header";

// Only fetched in December, so the rest of the year skips it entirely.
const ChristmasWelcome = lazy(() => import("../../easterEggs/ChristmasWelcome"));

// A malformed hash (e.g. "#%") is ignored rather than crashing the page.
function decodeHash(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return "";
  }
}

export default function Layout() {
  const { pathname, hash } = useLocation();

  // New page → top, unless the URL names a section (e.g. /research → /#research).
  useLayoutEffect(() => {
    const target = hash && document.getElementById(decodeHash(hash));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <>
      <Header />
      <main id="main-content" key={pathname}>
        <Outlet />
      </main>
      <Footer />
      {/* December only, for the first ten seconds after the site opens. */}
      {isChristmasSeason() && (
        <Suspense fallback={null}>
          <ChristmasWelcome />
        </Suspense>
      )}
    </>
  );
}

import { useLayoutEffect } from "react";
import ChristmasWelcome from "../../easterEggs/ChristmasWelcome";
import { Outlet, useLocation } from "react-router-dom";
import Footer from "../Footer/Footer";
import Header from "../Header/Header";

export default function Layout() {
  const { pathname, hash } = useLocation();

  // New page → top, unless the URL names a section (e.g. /research → /#research).
  useLayoutEffect(() => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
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
      <ChristmasWelcome />
    </>
  );
}

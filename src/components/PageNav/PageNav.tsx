import { type CSSProperties, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useOverscrollAdvance } from "../../hooks/useOverscrollAdvance";
import { usePageOrder } from "../../hooks/usePageOrder";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { hasHorizontalScrollAncestor } from "../../utils/interaction";
import { supportsViewTransitions } from "../../utils/viewTransitions";
import styles from "./PageNav.module.css";

function ignoresArrowKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.repeat) return true;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return true;
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return false;
  if (
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
    )
  ) {
    return true;
  }
  return hasHorizontalScrollAncestor(target, document.body);
}

export default function PageNav() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const navigate = useNavigate();
  const { current, previous, next } = usePageOrder();
  const previousPath = previous ? localizedPath(previous.route) : null;
  const nextPath = next ? localizedPath(next.route) : null;
  const progress = useOverscrollAdvance(nextPath);
  const viewTransition = supportsViewTransitions();

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (ignoresArrowKey(event)) return;
      const target =
        event.key === "ArrowLeft"
          ? previousPath
          : event.key === "ArrowRight"
            ? nextPath
            : null;
      if (!target) return;
      event.preventDefault();
      navigate(target, { viewTransition: supportsViewTransitions() });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, navigate, nextPath, previousPath]);

  if (!current) return null;

  const progressStyle = {
    "--advance-progress": `${progress * 100}%`,
  } as CSSProperties;

  return (
    <>
      <nav className={styles.edges} aria-label={t("pageNav.label")}>
        {previous && previousPath && (
          <Link
            className={`${styles.edge} ${styles.previous}`}
            to={previousPath}
            viewTransition={viewTransition}
            aria-label={t("pageNav.previousPage", {
              page: previous.label[language],
            })}
          >
            <i aria-hidden="true">←</i>
            <span>{previous.label[language]}</span>
          </Link>
        )}
        {next && nextPath && (
          <Link
            className={`${styles.edge} ${styles.next}`}
            to={nextPath}
            viewTransition={viewTransition}
            aria-label={t("pageNav.nextPage", { page: next.label[language] })}
          >
            <span>{next.label[language]}</span>
            <i aria-hidden="true">→</i>
          </Link>
        )}
      </nav>

      {next && progress > 0 && (
        <div className={styles.advance} style={progressStyle} aria-hidden="true">
          <span>
            {t("pageNav.next")}: {next.label[language]}
          </span>
          <i />
        </div>
      )}
    </>
  );
}

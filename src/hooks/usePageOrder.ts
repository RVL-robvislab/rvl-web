import { useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { content } from "../content/loadContent";
import type { NavItem } from "../content/schema";
import { isDetailPathOf } from "../routes";

export type PageDirection = -1 | 0 | 1;

export type PageMatch = {
  item: NavItem;
  index: number;
  isDetail: boolean;
};

export function normalizeContentPath(pathname: string): string {
  const withoutLanguage = pathname.replace(/^\/(?:zh|en)(?=\/|$)/u, "") || "/";
  return withoutLanguage.length > 1
    ? withoutLanguage.replace(/\/+$/u, "")
    : withoutLanguage;
}

export function matchPage(pathname: string): PageMatch | null {
  const normalized = normalizeContentPath(pathname);
  const exactIndex = content.site.nav.findIndex((item) => item.route === normalized);
  if (exactIndex >= 0) {
    return { item: content.site.nav[exactIndex], index: exactIndex, isDetail: false };
  }

  const detailIndex = content.site.nav.findIndex((item) =>
    isDetailPathOf(item.route, normalized),
  );
  if (detailIndex >= 0) {
    return {
      item: content.site.nav[detailIndex],
      index: detailIndex,
      isDetail: true,
    };
  }

  return null;
}

function directionBetween(from: PageMatch | null, to: PageMatch | null): PageDirection {
  if (!from || !to || from.isDetail || to.isDetail) return 0;
  return Math.sign(to.index - from.index) as PageDirection;
}

export function pageDirection(
  fromPathname: string | null,
  toPathname: string,
): PageDirection {
  if (!fromPathname) return 0;
  return directionBetween(matchPage(fromPathname), matchPage(toPathname));
}

export function usePageOrder() {
  const { pathname } = useLocation();
  const previousPathname = useRef<string | null>(null);
  const match = useMemo(() => matchPage(pathname), [pathname]);
  const direction = useMemo(() => {
    const previous = previousPathname.current;
    return previous ? directionBetween(matchPage(previous), match) : 0;
  }, [pathname, match]);

  useEffect(() => {
    previousPathname.current = pathname;
  }, [pathname]);

  return {
    pages: content.site.nav,
    current: match?.item ?? null,
    index: match?.index ?? -1,
    previous: match && match.index > 0 ? content.site.nav[match.index - 1] : null,
    next:
      match && match.index < content.site.nav.length - 1
        ? content.site.nav[match.index + 1]
        : null,
    isDetail: match?.isDetail ?? false,
    direction,
  };
}

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import styles from "./PlayMenu.module.css";

export type Toy =
  "spin" | "bounce" | "billiards" | "bubbles" | "shell" | "tetris" | "snake";

/*
 * The professor photo's right-click menu. Each toy toggles: picking one that is
 * already on resets it to how it started. "Reset all" puts everything back,
 * including the photo's dodging. Arrow keys move between items, Esc closes.
 */
export default function PlayMenu({
  x,
  y,
  active,
  onPick,
  onResetAll,
  onClose,
}: {
  x: number;
  y: number;
  active: Record<Toy, boolean>;
  onPick: (toy: Toy) => void;
  onResetAll: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: x, top: y });

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const box = menu.current?.getBoundingClientRect();
    if (!box) return;
    setPlace({
      left: Math.max(8, Math.min(x, window.innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - box.height - 8)),
    });
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [x, y]);

  useEffect(() => {
    const close = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onClose, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onClose, true);
    };
  }, [onClose]);

  const items: { toy: Toy; icon: string }[] = [
    { toy: "spin", icon: "🌀" },
    { toy: "bounce", icon: "🏀" },
    { toy: "billiards", icon: "🎱" },
    { toy: "bubbles", icon: "🫧" },
    { toy: "shell", icon: "🥤" },
    { toy: "tetris", icon: "🧱" },
    { toy: "snake", icon: "🐍" },
  ];

  return createPortal(
    <div
      ref={menu}
      className={styles.menu}
      role="menu"
      aria-label={t("play.menu")}
      style={{ left: place.left, top: place.top }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const all = [
          ...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []),
        ];
        const at = all.indexOf(document.activeElement as HTMLElement);
        const next =
          (at + (event.key === "ArrowDown" ? 1 : all.length - 1)) % all.length;
        all[next]?.focus();
      }}
    >
      <p className={styles.heading}>{t("play.menu")}</p>
      {items.map(({ toy, icon }) => (
        <button
          key={toy}
          type="button"
          role="menuitem"
          className={`${styles.item} ${active[toy] ? styles.on : ""}`}
          onClick={() => {
            onPick(toy);
            onClose();
          }}
        >
          <span aria-hidden="true">{icon}</span>
          <span>
            {active[toy] ? t(`play.${toy}Reset`) : t(`play.${toy}`)}
            {toy === "spin" && <small>{t("play.spinHint")}</small>}
            {toy === "billiards" && <small>{t("play.billiardsHint")}</small>}
            {toy === "bubbles" && <small>{t("play.bubblesHint")}</small>}
            {toy === "shell" && <small>{t("play.shellHint")}</small>}
            {toy === "tetris" && <small>{t("play.tetrisHint")}</small>}
            {toy === "snake" && <small>{t("play.snakeHint")}</small>}
          </span>
        </button>
      ))}
      <hr />
      <button
        type="button"
        role="menuitem"
        className={styles.item}
        onClick={() => {
          onResetAll();
          onClose();
        }}
      >
        <span aria-hidden="true">↺</span>
        <span>{t("play.resetAll")}</span>
      </button>
    </div>,
    document.body,
  );
}

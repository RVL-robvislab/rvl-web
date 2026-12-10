import styles from "./SantaHat.module.css";

/*
 * A Santa hat for the professor's photo, drawn here (no image file). The hat
 * sits on the top-right of a round photo, tipped over; the photo's container
 * must be `position: relative`. `className` can adjust size and placement.
 */
export default function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`${styles.hat} ${className}`}
      viewBox="0 0 120 100"
      aria-hidden="true"
      focusable="false"
    >
      {/* Red body, flopping over to the right. */}
      <path
        d="M14 74 C 20 40, 46 14, 78 12 C 94 11, 104 18, 106 30 C 96 26, 88 28, 86 40 C 92 50, 100 62, 104 74 Z"
        fill="#d62839"
      />
      {/* Shading on the fold. */}
      <path
        d="M78 12 C 94 11, 104 18, 106 30 C 96 26, 88 28, 86 40 C 82 30, 76 22, 66 18 Z"
        fill="#a3172a"
      />
      <path
        d="M30 70 C 36 46, 54 28, 72 22 C 58 34, 48 52, 46 72 Z"
        fill="#ef4a5c"
        opacity="0.6"
      />
      {/* White fur brim. */}
      <rect x="6" y="66" width="108" height="24" rx="12" fill="#f8f9fb" />
      <path
        d="M12 86 C 40 92, 80 92, 108 86"
        stroke="#d9dde5"
        strokeWidth="3"
        fill="none"
      />
      {/* Pompom. */}
      <circle cx="104" cy="36" r="12" fill="#f8f9fb" />
      <circle cx="100" cy="32" r="4" fill="#ffffff" />
    </svg>
  );
}

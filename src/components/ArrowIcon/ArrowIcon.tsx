import styles from "./ArrowIcon.module.css";

type ArrowIconProps = {
  external?: boolean;
};

export default function ArrowIcon({ external = false }: ArrowIconProps) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      {external ? (
        <>
          <path d="M6 14 14 6" />
          <path d="M8 6h6v6" />
        </>
      ) : (
        <>
          <path d="M3 10h13" />
          <path d="m11 5 5 5-5 5" />
        </>
      )}
    </svg>
  );
}

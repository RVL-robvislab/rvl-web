import { Link } from "react-router-dom";
import styles from "./ViewAll.module.css";

/*
 * "View all" link at the bottom right of a section: a pill with a round
 * gradient arrow. Used on the home sections and the professor's page.
 */
export default function ViewAll({ to, label }: { to: string; label: string }) {
  return (
    <div className={styles.row}>
      <Link className={styles.link} to={to}>
        <span>{label}</span>
        <span className={styles.arrow} aria-hidden="true">
          →
        </span>
      </Link>
    </div>
  );
}

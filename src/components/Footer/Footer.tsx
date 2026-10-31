import { content } from "../../content/loadContent";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <p className="container">
        © {new Date().getFullYear()} {content.site.name}
      </p>
    </footer>
  );
}

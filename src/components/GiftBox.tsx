import styles from "./notice.module.css";

/** A wrapped present. `excited` makes the lid jump now and then, as if something wants out. */
export function GiftBox({ excited = false }: { excited?: boolean }) {
  return (
    <svg className={styles.gift} data-excited={excited} viewBox="0 0 120 120" aria-hidden>
      <ellipse cx="60" cy="111" rx="40" ry="5" fill="#34203f" opacity="0.1" />
      <path d="M22 54h76v50a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="#c2185b" />
      <path d="M52 54h16v56H52z" fill="#f6c667" />
      <path d="M22 54h76v7H22z" fill="#34203f" opacity="0.16" />
      <g className={styles.lid}>
        <path d="M60 36C52 16 28 12 29 25c1 9 18 12 31 11zM60 36C68 16 92 12 91 25c-1 9-18 12-31 11z" fill="none" stroke="#f6c667" strokeWidth="6" strokeLinejoin="round" />
        <rect x="16" y="37" width="88" height="19" rx="4" fill="#d8326f" />
        <path d="M51 37h18v19H51z" fill="#fbd98f" />
      </g>
    </svg>
  );
}

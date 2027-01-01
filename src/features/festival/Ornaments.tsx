/** Printed decoration for the vintage card. Everything takes its colour from the text around it. */

/** A double-ruled frame with a scroll in each corner. */
export const Frame = ({ className }: { className?: string }) => (
  <span className={className} aria-hidden>
    {[0, 1, 2, 3].map((i) => (
      <svg key={i} viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M2 60V22C2 12 12 2 22 2h38" />
        <path d="M10 10c16-2 27 7 25 18-1 9-14 10-15 2 0-6 8-7 9-2M10 10c-2 16 7 27 18 25 9-1 10-14 2-15-6 0-7 8-2 9" />
        <path d="M37 12c5-4 11-4 16 0-5 4-11 4-16 0zM12 37c-4 5-4 11 0 16 4-5 4-11 0-16z" fill="currentColor" stroke="none" />
        <circle cx="10" cy="10" r="2.500" fill="currentColor" stroke="none" />
      </svg>
    ))}
  </span>
);

export const Divider = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 160 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
    <path d="M66 10C54 0 44 2 42 8c-1 6 8 7 8 2M94 10c12-10 22-8 24-2 1 6-8 7-8 2M4 10h32M156 10h-32" />
    <path d="M80 3l6 7-6 7-6-7z" fill="currentColor" stroke="none" />
  </svg>
);

const HOURS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** For New Year: a clock whose hands reach midnight as the card opens. */
export const Clock = ({ className, hour, minute }: { className?: string; hour: string; minute: string }) => (
  <svg className={className} viewBox="-60 -60 120 120" aria-hidden>
    <circle r="57" fill="none" stroke="currentColor" strokeWidth="4" />
    <circle r="51" fill="#fff8e3" stroke="currentColor" strokeWidth="1" />
    <circle r="31" fill="none" stroke="currentColor" strokeWidth="0.8" />
    {Array.from({ length: 60 }, (_, i) => <path key={i} d={i % 5 ? "M0-50V-48" : "M0-50V-46"} transform={`rotate(${i * 6})`} stroke="currentColor" strokeWidth={i % 5 ? 0.7 : 1.6} />)}
    {HOURS.map((h, i) => <text key={h} transform={`rotate(${i * 30})`} y="-35" textAnchor="middle" fontSize="10.500" fontWeight="700" fontFamily="Georgia, serif" fill="currentColor">{h}</text>)}
    <g className={hour} fill="currentColor"><path d="M-1.600 6V-14h3.200V6zM0-28l5 9-5 6-5-6z" /></g>
    <g className={minute} fill="currentColor"><path d="M-1 9V-34h2V9zM0-46l3.500 9L0-31l-3.500-6z" /></g>
    <circle r="3.500" fill="currentColor" />
  </svg>
);

/** The name as it's always written, with "Love" in the accent colour. */
export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={className}>With<span style={{ color: "var(--wordmark, var(--color-rose, var(--rose)))" }}>Love</span></span>;
}

/** The logo: a W with open arms, holding a heart. Decorative, as the name is always beside it or in the label. */
export function LogoMark({ size, className }: { size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" alt="" width={size} height={size} className={className} />;
}

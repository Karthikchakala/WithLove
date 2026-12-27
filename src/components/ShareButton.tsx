"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The phone's own share sheet, which reaches Instagram and anything else installed. Hidden where there isn't one. */
export function ShareButton({ link, className }: { link: string; className: string }) {
  const can = useSyncExternalStore(never, () => typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches, () => false);
  if (!can) return null;
  // Closing the sheet without choosing counts as an error, and needs no message.
  return <button type="button" className={className} onClick={() => void navigator.share({ url: link }).catch(() => {})}>Share…</button>;
}

"use client";

import { useLayoutEffect } from "react";
import { applyTheme } from "@/lib/theme";

/** Follows the device, and a switch made in another tab. Also covers pages drawn without the first script, such as "not found". */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme();
    const device = matchMedia("(prefers-color-scheme: dark)");
    device.addEventListener("change", applyTheme);
    addEventListener("storage", applyTheme);
    return () => {
      device.removeEventListener("change", applyTheme);
      removeEventListener("storage", applyTheme);
    };
  }, []);
  return null;
}

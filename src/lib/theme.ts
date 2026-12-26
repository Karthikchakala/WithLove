type Theme = "light" | "dark";


/**
 * Runs before the page is drawn, so the wrong colours never flash. Follows the device unless a choice was saved.
 * The stylesheets look only at `data-theme` on <html>. ThemeSync keeps it right from then on.
 */
export const THEME_SCRIPT = `(function () {
  var theme;
  try { theme = localStorage.getItem("theme"); } catch (e) {}
  if (theme !== "light" && theme !== "dark") theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
})();`;

const deviceTheme = (): Theme => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function savedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem("theme");
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

const show = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;
  // Colours the browser's own bars on phones.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => (m.content = theme === "dark" ? "#1b1220" : "#fbf0e6"));
};
export const applyTheme = () => show(savedTheme() ?? deviceTheme());

/** Switches to the other one. Choosing what the device already uses goes back to following it. */
export function switchTheme() {
  const next: Theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  const change = () => {
    show(next);
    try {
      if (next === deviceTheme()) localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {
      // Storage is blocked, so the choice lasts only until the page closes.
    }
  };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(change);
  else change();
}

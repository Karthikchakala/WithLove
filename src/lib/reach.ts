import { unstable_rethrow } from "next/navigation";

export const UNREACHED = "That didn't go through. Check your connection and try again. Nothing you typed is lost.";

/**
 * Runs a server action from a form. Without this, a dropped connection would replace the
 * whole page with an error and lose everything typed into it. Redirects still pass through.
 */
export async function reach<T>(run: () => Promise<T>): Promise<{ value: T } | { failed: string }> {
  try {
    return { value: await run() };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { failed: UNREACHED };
  }
}

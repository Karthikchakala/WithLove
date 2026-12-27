/**
 * Keeps the browser's history level with the gift, so a phone's Back button goes one step back
 * instead of leaving. Step 0 is the front, and each step after it is one entry further on.
 */
const here = () => (history.state as { giftStep?: number } | null)?.giftStep ?? 0;

export const stepForward = (step: number) => history.pushState({ giftStep: step }, "");

export function stepBack(step: number) {
  if (here() > step) history.go(step - here());
}

/** Calls back with the step to show whenever Back or Forward is pressed. */
export function onStepChange(show: (step: number) => void): () => void {
  const change = () => show(here());
  addEventListener("popstate", change);
  return () => removeEventListener("popstate", change);
}

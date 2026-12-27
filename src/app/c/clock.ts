/** Smaller differences are only the time the page took to arrive. */
const TOLERATED = 60_000;

/**
 * How far this device's clock is from the real time. A phone set an hour fast would otherwise think
 * a link had opened, or closed, when it hadn't, and keep reloading the page.
 */
export function clockError(serverNow: number, deviceNow = Date.now()): number {
  const error = deviceNow - serverNow;
  return Math.abs(error) > TOLERATED ? error : 0;
}

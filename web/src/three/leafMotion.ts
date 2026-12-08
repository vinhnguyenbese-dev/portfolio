// How a leaf moves while it turns about the spine.

/** How far a page's outer edge lags behind while it turns, in meters. */
export const BEND = 0.08

/**
 * Curl of a page at this angle (0 lying on the right, PI on the left), turning in direction dir
 * (1 forward, -1 back). The outer edge trails behind the turn, most when the page stands upright.
 * While the whole book closes, its pages swing with the rigid cover and stay flat: a curl would
 * leave their edges standing up out of the shut cover.
 */
export function pageBend(angle: number, dir: number, closing: boolean) {
  return closing ? 0 : BEND * Math.sin(angle) * dir
}

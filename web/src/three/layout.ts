import * as THREE from 'three'

// World units are roughly meters. The wall is the plane z = 0, the desk top is y = 0.
export const BOARD_W = 2.4
export const BOARD_H = 1.5
export const BOARD_Y = 1.0
export const CORK_Z = 0.03
export const FRAME = 0.08

export const BOOK_POS = new THREE.Vector3(0, 0, 0.64)

export const POSES = {
  board: { pos: new THREE.Vector3(0, 1.08, 2.75), look: new THREE.Vector3(0, 0.98, 0) },
  desk: { pos: new THREE.Vector3(0, 1.21, 1.09), look: new THREE.Vector3(0, 0, 0.61) },
}

/** Board coordinates in percent (as in the mockup) to board-local meters. */
export function boardXY(xPct: number, yPct: number): [number, number] {
  return [(xPct / 100 - 0.5) * BOARD_W, (0.5 - yPct / 100) * BOARD_H]
}

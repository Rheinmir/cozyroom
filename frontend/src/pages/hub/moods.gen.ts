// Made by scripts/room-art/moods.sh. Do not edit.
/** What is seen while a sound is heard, public/looks/moods/<look>/<sound>.webp, frames side by side with GAP between: how many, ms a frame, on the screen or in the window, and where that lies in a room 1280 wide. */
export const MOODS: Record<string, readonly [many: number, ms: number, screen: boolean, x: number, y: number, w: number, h: number]> = {
  'night': [8, 420, false, 796, 260, 200, 309],
  'ocean': [12, 260, false, 796, 260, 200, 309],
  'rain': [8, 90, false, 796, 260, 200, 309],
  'stream': [8, 120, false, 796, 260, 200, 309],
  'fire': [14, 100, true, 249, 356, 155, 214],
  'balanced-noise': [4, 110, true, 249, 356, 155, 214],
  'bright-noise': [4, 90, true, 249, 356, 155, 214],
  'dark-noise': [8, 300, true, 249, 356, 155, 214],
}
export const GAP = 2

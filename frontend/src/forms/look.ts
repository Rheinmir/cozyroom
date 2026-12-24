/** Is the look on the screen a dark one? Paper then starts in "Tiết kiệm mực". */
export function darkLook() {
  const c = document.createElement('canvas').getContext('2d')!
  c.fillStyle = 'white'; c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--c-surface-1').trim() || 'white'
  c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return .2126 * r + .7152 * g + .0722 * b < 110
}

const shapes = {
  rotate: '<rect x="7" y="4" width="10" height="16" rx="2" transform="rotate(45 12 12)"/><path d="M3 10a9 9 0 0 1 7-7M3 6v4h4m14 4a9 9 0 0 1-7 7m7-3v-4h-4"/>',
  book: '<path d="M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2Zm0 0v14M5 8l4 1m6 0 4-1M5 12l4 1m6 0 4-1"/>',
  history: '<circle cx="12" cy="10" r="7.5"/><path d="m7 16-1 6 6-3 6 3-1-6M12 5l1.5 3.5L17 10l-3.5 1.5L12 15l-1.5-3.5L7 10l3.5-1.5z"/>',
  swords: '<path d="M3 2l4.5 1.2L18 15l-3 3L3.2 7.5zM13 19l6-6m-2.5 3.5 5 5M20 22l2-2M10 14l-2 2-1 1-5 5m3-9 6 6M14 9l5-6 3-1-1 5-5 5"/>',
  volume: '<path d="M2 9h4l6-5v16l-6-5H2zM16 8q4 4 0 8m3.2-11q6 7 0 14"/>',
  muted: '<path d="M2 9h4l6-5v16l-6-5H2zM16 9l6 6m0-6-6 6"/>',
  fullscreen: '<path d="M9 3H3v6M15 3h6v6M3 15v6h6m12-6v6h-6"/>',
  shrink: '<path d="M3 9h6V3M21 9h-6V3M3 15h6v6m12-6h-6v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  eye: '<path d="M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Z"/><circle cx="12" cy="12" r="3.4"/>',
  map: '<path d="m2 5 7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  check: '<path d="m5 12 5 5 9-10" stroke-width="3"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.4"/>',
  play: '<path d="M6 3v18l14-9z" fill="currentColor"/>',
  gold: '<ellipse cx="12" cy="7" rx="9" ry="4"/><path d="M3 7v5c0 5 18 5 18 0V7M3 12v5c0 5 18 5 18 0v-5"/>',
  sword: '<path d="m3 21 6-6m-4-3 7 7M7.5 14.5 16 4l6-2-2 6L9.5 16.5M3 19l2 2"/>',
  shield: '<path d="M12 2 3 5v6q0 6 9 11 9-5 9-11V5zM12 6v11"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  castle: '<path d="M4 21h16m-14 0 1-11-2-2V3h3v3h3V3h2v3h3V3h3v5l-2 2 1 11M7 10h10M12 21v-6"/>',
  help: '<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17v.3"/>',
  target: '<circle cx="12" cy="12" r="8"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1.5"/>',
  hero: '<path d="M5 13V8l7-6 7 6v5l-4 7-2 1v-7l3-4-4 2-4-2 3 4v7l-2-1zM12 2v6"/>',
  bow: '<path d="m3 12 5-3 3-5 2-1 8 8-1 2-5 3-3 5zM3 12l9 9M3 21 21 3m-5 0h5v5"/>',
  crystal: '<path d="m12 2-8 8 8 12 8-12zM4 10h16m-8-8-3 8 3 12 3-12z"/>',
  assassin: '<path d="m5 19 3-3m-5-3 8 8M6 15 19 2l-2 7-8 9m7-3 6-6-4 9-5 3z"/>',
}
export type Icon = keyof typeof shapes
export function icon(name:Icon, size=22) {
  return `<svg aria-hidden="true" class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</svg>`
}

export const glyphs: Record<string, string> = {
  volume: '<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
  muted: '<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink: '<path d="M9 4v5H4m11-5v5h5m0 6h-5v5m-6 0v-5H4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  play: '<path fill="currentColor" d="M6 4Q6 2 8 3l13 8q1.5 1 0 2L8 21Q6 22 6 20z" stroke-width="1"/>',
  pause:
    '<rect x="5" y="4" width="5" height="16" rx="1.5" stroke="none" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.5" stroke="none" fill="currentColor"/>',
  gamepad:
    '<path d="M8 5h8q4 0 5 5l1 6c.6 3.9-2.2 4.7-4.1 2.8L15 16H9l-3 3c-1.6 1.6-4.6.9-4-3l1-6q1-5 5-5Z"/><path d="M6 10.7h4m-2-2v4m7-1.3h.1m2.8-2h.1"/>',
  gear: '<path d="m10 2-.7 2.6-2.2 1.2-2.6-.6-2 3.5L4.4 11v2l-1.9 2.3 2 3.5 2.6-.6 2.2 1.2L10 22h4l.7-2.6 2.2-1.2 2.6.6 2-3.5-1.9-2.3v-2l1.9-2.3-2-3.5-2.6.6-2.2-1.2L14 2z"/><circle cx="12" cy="12" r="3.3"/>',
  cup: '<path d="M7 3h10v6q0 6-5 6t-5-6z" fill="currentColor"/><path d="M6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v4m-4 2h8l-1-2H9z"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 4V3m6 5 2-2m-8 8 3-4"/>',
  wifi: '<path d="M2 8.5a15 15 0 0 1 20 0" stroke-width="2.4"/><path d="M5.5 12a10 10 0 0 1 13 0" stroke-width="2.4"/><path d="M9 15.5q3-2.5 6 0" stroke-width="2.4"/><circle cx="12" cy="19.3" r="1.6" fill="currentColor" stroke="none"/>',
  offline:
    '<path d="m3 3 18 18M2 8.5q1.6-1.6 4-2.6m5-1.1q7-.3 11 3.7M5.5 12q2-2 4.3-2.3m6.3.8 2.4 1.5M9 15.5q3-2.5 6 0M12 19h.1"/>',
  arrow: '<path d="M12 3 21 21l-9-5-9 5Z" fill="currentColor"/>',
  hand: '<path d="M7 12V4a1.5 1.5 0 0 1 3 0v7-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7q0 8-7 8-4 0-6.5-4L2 12q1-3 3-1l2 2"/>',
  run: '<circle cx="16" cy="4" r="2" fill="currentColor"/><path d="M5 10 9 7l5 1-4 7 5 2v5M14 8l2 4 5 1M9 14l-2 4H2" stroke-width="2.4"/>',
  again: '<path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/>',
  home: '<path d="M2 11 12 3l10 8M5 9v12h5v-6h4v6h5V9"/>',
  ok: '<path d="m4 13 5 5L20 6"/>',
}
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    glyphs[name] +
    '</svg>'
  )
}

// ArkWeb may expose only the logical key on an external keyboard.
export function keyCode(e:KeyboardEvent) {
  if(e.code && e.code!=='Unidentified') return e.code
  if(/^[a-z]$/i.test(e.key)) return 'Key'+e.key.toUpperCase()
  if(/^[0-9]$/.test(e.key)) return 'Digit'+e.key
  return e.key===' '?'Space':e.key
}

export function ignoreKey(e:KeyboardEvent) {
  return e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
    (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input, textarea, select')))
}

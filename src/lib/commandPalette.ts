export function openCommandPalette(): void {
  document.dispatchEvent(new CustomEvent('toggle-command-palette'))
}

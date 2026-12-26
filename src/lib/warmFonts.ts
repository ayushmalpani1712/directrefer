const FACES = [
  '400 1em "Plus Jakarta Sans"',
  '500 1em "Plus Jakarta Sans"',
  '600 1em "Plus Jakarta Sans"',
  '700 1em "Plus Jakarta Sans"',
  '500 1em "JetBrains Mono"',
  '600 1em "JetBrains Mono"',
]

export function warmFonts(): void {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  for (const face of FACES) {
    void document.fonts.load(face).catch(() => undefined)
  }
}

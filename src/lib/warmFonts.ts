const FACES = ['400 1em "Hanken Grotesk"', '600 1em "Hanken Grotesk"']

export function warmFonts(): void {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  for (const face of FACES) {
    void document.fonts.load(face).catch(() => undefined)
  }
}

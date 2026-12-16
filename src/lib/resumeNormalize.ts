const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff\u00ad]/g
const ODD_SPACES = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g
const DECORATIVE_BULLET = /^[\s]*[➢➤►▸▹▶◆◇■□▪▫❖✓✔✦✧○◦●•-][\s]+/u
const LETTER_SPACED = /^(?:\p{Lu}\s){2,}\p{Lu}(?:\s{2,}(?:\p{Lu}\s){1,}\p{Lu})*$/u

function collapseLetterSpacing(line: string): string {
  if (!LETTER_SPACED.test(line)) return line
  return line
    .split(/\s{2,}/)
    .map((word) => word.replace(/\s/g, ''))
    .join(' ')
}

export function normalizeResumeText(raw: string): string {
  const text = raw
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(ZERO_WIDTH, '')
    .replace(ODD_SPACES, ' ')
    .replace(/−/g, '-')
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')

  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      const spaced = collapseLetterSpacing(trimmed)
      const bulleted = DECORATIVE_BULLET.test(spaced) ? spaced.replace(DECORATIVE_BULLET, '• ') : spaced
      return bulleted.replace(/[ \t]+/g, ' ')
    })
    .filter((line) => !/^page \d+ of \d+$/i.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

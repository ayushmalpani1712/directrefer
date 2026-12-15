export function needsReadMark(activeId: string | null, unread: number | undefined, visible: boolean): boolean {
  return Boolean(activeId) && (unread ?? 0) > 0 && visible
}

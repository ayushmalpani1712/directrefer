export const TWO_PANE_QUERY = '(min-width: 1024px)'

export function conversationToAutoOpen(activeId: string, conversations: { id: string }[], twoPane: boolean, requestedId: string | null = null): string | null {
  if (requestedId || activeId || !twoPane || conversations.length === 0) return null
  return conversations[0].id
}

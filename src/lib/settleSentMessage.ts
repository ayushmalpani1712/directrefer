type Conv<M> = { id: string; lastMessage: string; messages: M[] }

export function settleSentMessage<M extends { id: string }, C extends Conv<M>>(
  conversations: C[],
  conversationId: string,
  tempId: string,
  saved: { id: string } | null | undefined,
  previousLastMessage: string,
): { ok: boolean; conversations: C[] } {
  const ok = Boolean(saved?.id)
  return {
    ok,
    conversations: conversations.map((c) => {
      if (c.id !== conversationId) return c
      if (ok) return { ...c, messages: c.messages.map((m) => (m.id === tempId ? { ...m, id: saved!.id } : m)) }
      return { ...c, messages: c.messages.filter((m) => m.id !== tempId), lastMessage: previousLastMessage }
    }),
  }
}

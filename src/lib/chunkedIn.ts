export const IN_CHUNK = 100

export async function selectIn<T, E = unknown>(
  ids: Iterable<string>,
  run: (chunk: string[]) => PromiseLike<{ data: T[] | null; error: E | null }>,
): Promise<{ data: T[]; error: E | null }> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return { data: [], error: null }
  const chunks: string[][] = []
  for (let i = 0; i < unique.length; i += IN_CHUNK) chunks.push(unique.slice(i, i + IN_CHUNK))
  const results = await Promise.all(chunks.map((c) => run(c)))
  const failed = results.find((r) => r.error)
  return { data: results.flatMap((r) => r.data ?? []), error: failed ? failed.error : null }
}

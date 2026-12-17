export type FilterValue = string | boolean | string[]
export type FilterState = Record<string, FilterValue>

export function parseFilters<T extends FilterState>(params: URLSearchParams, defaults: T): T {
  const out = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    const raw = params.get(key)
    if (raw === null) continue
    const def = defaults[key]
    if (Array.isArray(def)) {
      const all = params.getAll(key)
      const items = all.length > 1 ? all : raw.split(/,(?! )/)
      out[key] = items.map((s) => s.trim()).filter(Boolean) as T[typeof key]
    }
    else if (typeof def === 'boolean') out[key] = (raw === '1' || raw === 'true') as T[typeof key]
    else out[key] = raw as T[typeof key]
  }
  return out
}

function same(a: FilterValue, b: FilterValue) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => v === b[i])
  return a === b
}

export function writeFilters<T extends FilterState>(base: URLSearchParams, state: T, defaults: T): URLSearchParams {
  const out = new URLSearchParams(base)
  for (const key of Object.keys(defaults)) {
    const v = state[key]
    if (v === undefined || same(v, defaults[key]) || (Array.isArray(v) && v.length === 0) || v === '') {
      out.delete(key)
      continue
    }
    if (Array.isArray(v)) {
      out.delete(key)
      for (const item of v) out.append(key, item)
      continue
    }
    out.set(key, typeof v === 'boolean' ? (v ? '1' : '0') : v)
  }
  return out
}

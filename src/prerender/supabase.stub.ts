export const supabase = new Proxy({}, {
  get() {
    throw new Error('The database is not available while pages are prerendered')
  },
}) as never

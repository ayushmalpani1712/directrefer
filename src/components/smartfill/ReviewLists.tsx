import type { ListKey, ListRow } from '@/components/smartfill/review'

interface ReviewListsProps {
  lists: ListRow[]
  onToggle: (key: ListKey, id: string, checked: boolean) => void
}

export function ReviewLists({ lists, onToggle }: ReviewListsProps) {
  return (
    <>
      {lists.map((row) => (
        <fieldset key={row.key} className="rounded-xl border border-border/60 p-3">
          <legend className="sr-only">{row.label}</legend>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span aria-hidden="true" className="text-xs font-semibold">{row.label}</span>
            {row.confidence === 'low' && (
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                Check this
              </span>
            )}
          </div>
          <ul className="space-y-0.5">
            {row.items.map((item) => (
              <li key={item.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-muted/50">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => onToggle(row.key, item.id, e.target.checked)}
                    aria-label={item.label}
                    aria-describedby={item.detail ? `sf-${row.key}-${item.id}-detail` : undefined}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm">{item.label}</span>
                    {item.detail && (
                      <span id={`sf-${row.key}-${item.id}-detail`} className="block break-words text-xs text-muted-foreground line-clamp-2">{item.detail}</span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
    </>
  )
}

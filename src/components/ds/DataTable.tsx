import * as React from 'react'
import { cn } from '@/lib/utils'

export interface Column<T> {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  className?: string
  hideOnMobile?: boolean
  primary?: boolean
}

interface DataTableProps<T> {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  caption?: string
  empty?: React.ReactNode
  className?: string
}

export function DataTable<T>({ rows, columns, rowKey, onRowClick, caption, empty, className }: DataTableProps<T>) {
  if (rows.length === 0 && empty) return <>{empty}</>
  const primary = columns.find((c) => c.primary) ?? columns[0]
  const rest = columns.filter((c) => c !== primary && !c.hideOnMobile)
  return (
    <div className={className}>
      <div className="surface hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-[hsl(var(--surface-border))]">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-3 bg-v3-grey text-left text-[13px] font-medium text-muted-foreground', c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn('border-b border-[hsl(var(--surface-border))] last:border-0 transition-colors duration-fast', onRowClick && 'cursor-pointer hover:bg-[hsl(var(--surface-hover))]')}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3.5 align-middle', c.className)}>{c.cell(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden">
        {rows.map((row) => {
          const content = (
            <>
              <div className="min-w-0 [overflow-wrap:anywhere]">{primary.cell(row)}</div>
              {rest.length > 0 && (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-body-sm">
                  {rest.map((c) => (
                    <div key={c.key} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{c.header}</dt>
                      <dd className="min-w-0 [overflow-wrap:anywhere]">{c.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          )
          return (
            <li key={rowKey(row)}>
              {onRowClick ? (
                <button type="button" onClick={() => onRowClick(row)} className="surface surface-interactive focus-ring block w-full p-4 text-left">
                  {content}
                </button>
              ) : (
                <div className="surface p-4">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

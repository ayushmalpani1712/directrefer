// ============================================================================
// DirectRefer V2.0 — Migration Readiness Indicator
// ============================================================================
// Shows V2 table status in admin/settings. Probes REQUIRED_V2_TABLES fresh on
// every mount (no localStorage cache) and lists the missing tables by name.
// "Migration complete" is only claimed when every single check passed — a
// missing table or an unverifiable probe both keep the panel in a not-ready
// state.
// ============================================================================

import { BrandLoader } from '@/components/ds/BrandLoader'
import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Database } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { REQUIRED_V2_TABLES, checkRequiredTables, type TablePresence } from '@/lib/v2/probes'

export function MigrationReadiness() {
  const [presence, setPresence] = useState<Record<string, TablePresence> | null>(null)

  useEffect(() => {
    let cancelled = false
    checkRequiredTables().then((p) => {
      if (!cancelled) setPresence(p)
    })
    return () => { cancelled = true }
  }, [])

  if (!presence) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center gap-3">
          <BrandLoader size="sm" label="Checking" />
          <span className="text-sm text-muted-foreground">Checking V2 migration status...</span>
        </CardContent>
      </Card>
    )
  }

  const missing = REQUIRED_V2_TABLES.filter((t) => presence[t] === 'missing')
  const unverified = REQUIRED_V2_TABLES.filter((t) => presence[t] === 'unknown')
  const presentCount = REQUIRED_V2_TABLES.length - missing.length - unverified.length
  const allReady = missing.length === 0 && unverified.length === 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="h-4 w-4 text-primary" />
          V2 Migration Status
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {REQUIRED_V2_TABLES.map((table) => {
            const state = presence[table]
            const ready = state === 'present'
            return (
              <div key={table} className="flex items-center gap-3">
                {ready ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className={cn('flex-1 truncate font-mono text-sm', ready ? 'font-medium' : 'text-muted-foreground')}>
                  {table}
                </span>
                <span className={cn(
                  'text-xs font-medium',
                  ready ? 'text-success dark:text-success' : 'text-muted-foreground'
                )}>
                  {ready ? 'Ready' : state === 'missing' ? 'Missing' : 'Unverified'}
                </span>
              </div>
            )
          })}
        </div>
        <div className="mt-4 pt-3 border-t">
          <p className="text-xs text-muted-foreground">
            {allReady
              ? `All ${REQUIRED_V2_TABLES.length} V2 tables present. Migration complete.`
              : `${presentCount}/${REQUIRED_V2_TABLES.length} tables present.${missing.length ? ` Missing: ${missing.join(', ')}.` : ''}${unverified.length ? ` Could not verify: ${unverified.join(', ')}.` : ''} Not ready — run the pending migration SQL.`}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

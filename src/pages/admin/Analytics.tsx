import { StatGrid, StatTile } from '@/components/ds'
import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { fetchPlatformAnalytics, type PlatformAnalytics } from '@/lib/db'


const ROLE_COLORS: Record<string, string> = {
  student: 'bg-primary',
  professional: 'bg-primary',
  recruiter: 'bg-v3-raised',
  admin: 'bg-warning',
  unknown: 'bg-muted',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-warning/10 text-warning border-warning/25',
  accepted: 'bg-success/10 text-success border-success/25',
  rejected: 'bg-error/10 text-error border-error/25',
  expired: 'bg-muted/10 text-muted-foreground border-border',
}

export default function AdminAnalytics() {
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null)
  const [loading, setLoading] = useState(true)

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchPlatformAnalytics()
      setAnalytics(data)
    } catch {
      toast.error('Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadAnalytics() }, [loadAnalytics])

  if (loading || !analytics) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="">
              <CardContent className="p-6">
                <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                <div className="mt-2 h-8 w-16 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  const maxRoleCount = Math.max(...analytics.usersByRole.map((r) => r.count), 1)

  return (
    <div className="space-y-6">
      <StatGrid band>
        <StatTile label="Total users" value={analytics.totalUsers} href="/admin/users" />
        <StatTile label="Total referrals" value={analytics.totalReferrals} href="/admin/referrals" />
        <StatTile label="Messages" value={analytics.totalMessages} href="/admin/messages" />
        <StatTile label="Jobs" value={analytics.totalJobs} />
        <StatTile label="Active this week" value={analytics.activeUsersThisWeek} href="/admin/users" />
        <StatTile label="Referrals this week" value={analytics.referralsThisWeek} href="/admin/referrals" />
        {analytics.conversionRate > 0 && <StatTile label="Referral conversion rate" value={`${analytics.conversionRate}%`} />}
      </StatGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <Card className="">
            <CardHeader><CardTitle className="text-base">Users by Role</CardTitle></CardHeader>
            <CardContent className="space-y-3 pt-2">
              {analytics.usersByRole.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No user data</p>
              ) : (
                analytics.usersByRole.map((r) => (
                  <div key={r.role} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="capitalize font-medium">{r.role.replace('_', ' ')}</span>
                      <span className="text-muted-foreground">{r.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className={`h-full rounded-full ${ROLE_COLORS[r.role] || ROLE_COLORS.unknown}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(r.count / maxRoleCount) * 100}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="">
            <CardHeader>
              <CardTitle className="text-base">Referral status breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-2">
              {analytics.referralStatusBreakdown.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No referral data</p>
              ) : (
                analytics.referralStatusBreakdown.map((r) => (
                  <div key={r.status} className="flex items-center justify-between rounded-xl border border-border p-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={`capitalize text-xs ${STATUS_COLORS[r.status] || ''}`}>
                        {r.status}
                      </Badge>
                    </div>
                    <span className="text-sm font-semibold">{r.count}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  )
}

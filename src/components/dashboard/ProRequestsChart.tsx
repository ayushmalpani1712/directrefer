import { useState } from 'react'
import { HIDDEN } from '@/config/features'
import { Link } from 'react-router'
import { SectionHeading, Surface } from '@/components/ds'
import { LazyArea, LazyAreaChart, LazyCartesianGrid, LazyResponsiveContainer, LazyTooltip, LazyXAxis, LazyYAxis } from '@/components/Charts'
import ChartTooltip from '@/components/ChartTooltip'
import { getPresetRange, type DateRange } from '@/components/analytics/DateRangeSelector'
import { useFilteredProMonthly } from '@/hooks/useAnalytics'

const TICK = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 }

export function ProRequestsChart() {
  const [range] = useState<DateRange>(() => {
    const { from, to } = getPresetRange('6m')
    return { preset: '6m', from, to }
  })
  const data = useFilteredProMonthly(range)
  const empty = data.every((m) => !m.referrals && !m.accepted)

  return (
    <Surface as="section" aria-labelledby="pro-chart-title">
      <SectionHeading
        title={<span id="pro-chart-title">Requests over time</span>}
        description="Received vs accepted, last 6 months"
        action={HIDDEN.analyticsPages ? undefined : <Link to="/app/analytics" className="tap-target focus-ring rounded text-sm text-primary hover:underline">Details</Link>}
      />
      {empty ? (
        <p className="mt-3 text-sm text-muted-foreground">Your chart appears once you receive referral requests.</p>
      ) : (
        <div className="mt-3 h-[220px]" role="img" aria-label={`Requests received and accepted per month: ${data.map((m) => `${m.label} ${m.referrals} received, ${m.accepted} accepted`).join('; ')}`}>
          <LazyResponsiveContainer width="100%" height={220}>
            <LazyAreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="proReq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <LazyCartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <LazyXAxis dataKey="label" axisLine={false} tickLine={false} tick={TICK} />
              <LazyYAxis axisLine={false} tickLine={false} tick={TICK} allowDecimals={false} />
              <LazyTooltip content={<ChartTooltip />} />
              <LazyArea type="monotone" dataKey="referrals" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#proReq)" name="Received" />
              <LazyArea type="monotone" dataKey="accepted" stroke="hsl(var(--brand-purple, 241 36% 65%))" strokeWidth={2} fill="transparent" name="Accepted" />
            </LazyAreaChart>
          </LazyResponsiveContainer>
        </div>
      )}
    </Surface>
  )
}

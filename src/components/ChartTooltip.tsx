import type { TooltipProps } from 'recharts';

export default function ChartTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;

  return (
    <div
      style={{
        background: 'var(--v3-canvas)',
        border: '1px solid var(--v3-line)',
        borderRadius: 8,
        boxShadow: 'var(--shadow-md)',
        padding: '10px 14px',
        fontSize: 12,
        color: 'var(--v3-ink)',
      }}
    >
      {label && (
        <div style={{ marginBottom: 4, fontWeight: 600, color: 'var(--v3-ink)' }}>
          {label}
        </div>
      )}
      {payload.map((entry, index) => (
        <div key={index} style={{ color: entry.color || 'var(--v3-ink)' }}>
          {entry.name} : {entry.value}
        </div>
      ))}
    </div>
  );
}

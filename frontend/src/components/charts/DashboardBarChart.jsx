import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function DashboardBarChart({ data, tone = 'light', color = '#059669' }) {
  const isCyber = tone === 'cyber'

  if (!data || data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        No chart data yet.
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={isCyber ? '#312e81' : '#e2e8f0'} />
        <XAxis
          dataKey="label"
          stroke={isCyber ? '#94a3b8' : '#64748b'}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke={isCyber ? '#94a3b8' : '#64748b'}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{
            borderRadius: '0.75rem',
            border: `1px solid ${isCyber ? '#334155' : '#e2e8f0'}`,
            backgroundColor: isCyber ? '#0f172a' : '#ffffff',
            color: isCyber ? '#f8fafc' : '#0f172a',
            fontSize: '0.8rem',
          }}
        />
        <Bar dataKey="value" fill={color} radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default DashboardBarChart

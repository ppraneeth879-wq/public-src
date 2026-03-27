import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export default function RechartsHistogramPane({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 12, left: 32, bottom: 36 }} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke="#e0e0e0" />
        <XAxis
          dataKey="state"
          tick={{ fontSize: 10, fill: '#525252', fontFamily: 'IBM Plex Mono, monospace' }}
          tickLine={false}
          axisLine={{ stroke: '#e0e0e0' }}
          label={{ value: 'Computational basis states', position: 'insideBottom', offset: -20, fontSize: 11, fill: '#6f6f6f' }}
          interval={data.length > 16 ? Math.floor(data.length / 8) : 0}
        />
        <YAxis
          domain={[0, 100]}
          ticks={[0, 20, 40, 60, 80, 100]}
          tick={{ fontSize: 10, fill: '#525252' }}
          tickLine={false}
          axisLine={false}
          width={40}
          label={{ value: 'Probability (%)', angle: -90, position: 'insideLeft', offset: -16, fontSize: 11, fill: '#6f6f6f' }}
        />
        <Tooltip
          formatter={(val) => [`${Number(val).toFixed(1)}%`, 'Probability']}
          labelFormatter={(label) => `|${label}>`}
          contentStyle={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: 2, fontSize: 12 }}
          cursor={{ fill: 'rgba(15,98,254,0.06)' }}
        />
        <Bar dataKey="prob" fill="#0f62fe" radius={[1, 1, 0, 0]} maxBarSize={48} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

'use client';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

const BRAND = '#145C43', BRAND2 = '#247A5A', GOLD = '#D5B46A', DANGER = '#C25A45', INFO = '#3E6E9E', GRAY = '#9BA398';
export const PALETTE = [BRAND, GOLD, BRAND2, INFO, DANGER, GRAY, '#84B99F', '#B99A4F'];

const tooltipStyle = { borderRadius: 12, border: 'none', fontFamily: 'inherit', fontSize: 13, direction: 'rtl' as const, boxShadow: '0 4px 16px rgba(0,0,0,.15)' };

export function TrendChart({ data, keys, height = 260 }: { data: Array<Record<string, string | number>>; keys: Array<{ key: string; label: string; color?: string }>; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <defs>
          {keys.map((k, i) => (
            <linearGradient key={i} id={`g-${k.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={k.color ?? BRAND} stopOpacity={0.35} />
              <stop offset="100%" stopColor={k.color ?? BRAND} stopOpacity={0.03} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DE" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} reversed />
        <YAxis tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} width={44} orientation="right" />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
        {keys.map((k, i) => (
          <Area key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={k.color ?? BRAND} strokeWidth={2.5} fill={`url(#g-${k.key})`} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, keys, height = 260, horizontal = false }: { data: Array<Record<string, string | number>>; keys: Array<{ key: string; label: string; color?: string }>; height?: number; horizontal?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DE" vertical={false} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} width={90} orientation="right" />
          </>
        ) : (
          <>
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} reversed />
            <YAxis tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} width={44} orientation="right" />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} />
        {keys.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />}
        {keys.map((k) => (
          <Bar key={k.key} dataKey={k.key} name={k.label} fill={k.color ?? BRAND} radius={[6, 6, 0, 0]} maxBarSize={38} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 240 }: { data: Array<{ name: string; value: number }>; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={3} strokeWidth={0}>
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function LinesChart({ data, keys, height = 260 }: { data: Array<Record<string, string | number>>; keys: Array<{ key: string; label: string; color?: string }>; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E5DE" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} reversed />
        <YAxis tick={{ fontSize: 12, fill: '#9BA398' }} tickLine={false} axisLine={false} width={44} orientation="right" />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
        {keys.map((k) => (
          <Line key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={k.color ?? BRAND} strokeWidth={2.5} dot={{ r: 3 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

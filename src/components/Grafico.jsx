import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { bs } from '../lib/format'

export default function Grafico({ datos, ejeX, formatoX, series = [], alto = 240 }) {
  if (!datos?.length) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
        Todavía no hay datos para graficar
      </div>
    )
  }

  return (
    <div className="w-full" style={{ height: alto }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={datos} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis
            dataKey={ejeX}
            tickFormatter={formatoX}
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip
            formatter={(valor, nombre) => [bs(valor), nombre]}
            labelFormatter={(etiqueta) => (formatoX ? formatoX(etiqueta) : etiqueta)}
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #ffedd5',
              fontSize: 12,
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) =>
            s.tipo === 'linea' ? (
              <Line
                key={s.clave}
                type="monotone"
                dataKey={s.clave}
                name={s.nombre}
                stroke={s.color}
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
            ) : (
              <Bar
                key={s.clave}
                dataKey={s.clave}
                name={s.nombre}
                fill={s.color}
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
              />
            )
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

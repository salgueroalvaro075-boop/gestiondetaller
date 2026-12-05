import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Empty, ErrorBox, Field, PageHeader, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import { daysAgoISO, fmtDate, fmtMoney, hoursBetween, orderLabel, todayISO } from '../lib/format'

interface Row {
  items: { id: string; description: string; specialty: string | null; finished_at: string; order: { order_number: number; id: string } | null }[]
  assigns: { technician_id: string; started_at: string | null; finished_at: string; technician: { full_name: string } | null }[]
  ordersIn: number
  ordersDone: number
  ordersDelivered: number
  quotesApproved: number
  payments: number
}

async function loadReport(from: string, to: string, isAdmin: boolean): Promise<Row> {
  const start = `${from}T00:00:00`
  const end = `${to}T23:59:59.999`
  const startIso = new Date(start).toISOString()
  const endIso = new Date(end).toISOString()

  const it = await supabase.from('work_items').select('id, description, specialty, finished_at, order:work_orders(id, order_number)')
    .eq('status', 'finalizado').gte('finished_at', startIso).lte('finished_at', endIso).order('finished_at', { ascending: false })
  check(it.error)
  const as = await supabase.from('work_assignments').select('technician_id, started_at, finished_at, technician:profiles!technician_id(full_name)')
    .eq('status', 'finalizado').gte('finished_at', startIso).lte('finished_at', endIso)
  check(as.error)
  const oi = await supabase.from('work_orders').select('id', { count: 'exact', head: true }).gte('entry_date', from).lte('entry_date', to)
  check(oi.error)
  const od = await supabase.from('work_orders').select('id', { count: 'exact', head: true }).in('status', ['finalizada', 'entregada']).gte('finished_at', startIso).lte('finished_at', endIso)
  check(od.error)
  const odl = await supabase.from('work_orders').select('id', { count: 'exact', head: true }).eq('status', 'entregada').gte('delivered_at', startIso).lte('delivered_at', endIso)
  check(odl.error)
  const qa = await supabase.from('quotes').select('total').eq('status', 'aprobada').gte('created_at', startIso).lte('created_at', endIso)
  check(qa.error)
  let payments = 0
  if (isAdmin) {
    const p = await supabase.from('payments').select('amount').gte('payment_date', from).lte('payment_date', to)
    check(p.error)
    payments = ((p.data ?? []) as { amount: number }[]).reduce((s, x) => s + Number(x.amount), 0)
  }
  return {
    items: (it.data ?? []) as unknown as Row['items'],
    assigns: (as.data ?? []) as unknown as Row['assigns'],
    ordersIn: oi.count ?? 0,
    ordersDone: od.count ?? 0,
    ordersDelivered: odl.count ?? 0,
    quotesApproved: ((qa.data ?? []) as { total: number }[]).reduce((s, x) => s + Number(x.total), 0),
    payments,
  }
}

export default function Reports() {
  const { profile } = useAuth()
  const isAdmin = profile!.role === 'admin'
  const [from, setFrom] = useState(daysAgoISO(30))
  const [to, setTo] = useState(todayISO())
  const { data, loading, error, reload } = useLoad(() => loadReport(from, to, isAdmin), [from, to])

  const prod = useMemo(() => {
    const m = new Map<string, { name: string; count: number; hours: number; timed: number }>()
    for (const a of data?.assigns ?? []) {
      const cur = m.get(a.technician_id) ?? { name: a.technician?.full_name ?? '—', count: 0, hours: 0, timed: 0 }
      cur.count++
      const h = hoursBetween(a.started_at, a.finished_at)
      if (h !== null) { cur.hours += h; cur.timed++ }
      m.set(a.technician_id, cur)
    }
    return [...m.values()].sort((x, y) => y.count - x.count)
  }, [data])

  return (
    <>
      <PageHeader title="Reportes" subtitle="Productividad y resumen del taller por período." />
      <Card>
        <div className="inline-form">
          <Field label="Desde"><input className="input" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Hasta"><input className="input" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      </Card>
      {loading && !data ? <Spinner /> : error || !data ? <ErrorBox text={error ?? 'Error al cargar'} onRetry={() => void reload()} /> : (
        <>
          <div className="stats">
            <div className="stat"><div className="stat-value">{data.ordersIn}</div><div className="stat-label">Órdenes ingresadas</div></div>
            <div className="stat stat-green"><div className="stat-value">{data.ordersDone}</div><div className="stat-label">Órdenes finalizadas</div></div>
            <div className="stat"><div className="stat-value">{data.ordersDelivered}</div><div className="stat-label">Órdenes entregadas</div></div>
            <div className="stat"><div className="stat-value">{data.items.length}</div><div className="stat-label">Trabajos finalizados</div></div>
            <div className="stat"><div className="stat-value">{fmtMoney(data.quotesApproved)}</div><div className="stat-label">Cotizado y aprobado</div></div>
            {isAdmin && <div className="stat stat-green"><div className="stat-value">{fmtMoney(data.payments)}</div><div className="stat-label">Pagos recibidos</div></div>}
          </div>

          <Card title="Productividad por técnico">
            {prod.length === 0 ? <Empty text="No hay asignaciones finalizadas en el período." /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Técnico</th><th className="num">Trabajos finalizados</th><th className="num">Tiempo promedio (h)</th></tr></thead>
                  <tbody>
                    {prod.map((p) => (
                      <tr key={p.name}><td>{p.name}</td><td className="num">{p.count}</td><td className="num">{p.timed ? (p.hours / p.timed).toFixed(1) : '—'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted small" style={{ marginTop: 8 }}>El tiempo se mide desde que el técnico pone el trabajo "en proceso" hasta que lo finaliza.</p>
          </Card>

          <Card title="Trabajos finalizados en el período">
            {data.items.length === 0 ? <Empty text="No hay trabajos finalizados en el período." /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Fecha</th><th>Orden</th><th>Trabajo</th><th>Especialidad</th></tr></thead>
                  <tbody>
                    {data.items.map((i) => (
                      <tr key={i.id}>
                        <td>{fmtDate(i.finished_at)}</td>
                        <td>{i.order ? <Link to={`/ordenes/${i.order.id}`}>{orderLabel(i.order.order_number)}</Link> : '—'}</td>
                        <td className="clip">{i.description}</td><td>{i.specialty ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  )
}

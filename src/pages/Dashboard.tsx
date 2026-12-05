import { Link } from 'react-router-dom'
import { Card, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { loadDashboard } from '../services/dashboard'
import { ASSIGNMENT_STATUS, ITEM_STATUS, ORDER_STATUS, ORDER_STATUS_KEYS, QUOTE_STATUS } from '../lib/constants'
import { fmtMoney } from '../lib/format'
import type { AssignmentStatus, ItemStatus, OrderStatus, QuoteStatus } from '../types'

function Stat({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: string }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  )
}

export default function Dashboard() {
  const { profile } = useAuth()
  const role = profile!.role
  const { data: d, loading, error, reload } = useLoad(() => loadDashboard(role), [role])
  const sum = (o: Record<string, number>, keys: string[]) => keys.reduce((s, k) => s + (o[k] ?? 0), 0)

  if (loading && !d) return <Spinner />
  if (error || !d) return <ErrorBox text={error ?? 'No se pudo cargar el panel.'} onRetry={() => void reload()} />

  if (role === 'tecnico') {
    const keys = Object.keys(ASSIGNMENT_STATUS) as AssignmentStatus[]
    return (
      <>
        <PageHeader title="Panel de control" subtitle={`Hola, ${profile!.full_name}. Este es el resumen de tus trabajos asignados.`}
          actions={<Link className="btn btn-primary" to="/mis-trabajos">Ver mis trabajos</Link>} />
        <div className="stats">
          {keys.map((k) => <Stat key={k} label={ASSIGNMENT_STATUS[k].label} value={d.mine[k] ?? 0} />)}
        </div>
      </>
    )
  }

  const itemKeys = Object.keys(ITEM_STATUS) as ItemStatus[]
  const quoteKeys = Object.keys(QUOTE_STATUS) as QuoteStatus[]

  return (
    <>
      <PageHeader title="Panel de control" subtitle="Resumen de la operación del taller." />

      <h2 className="section-title">Órdenes de trabajo</h2>
      <div className="stats">
        <Stat label="Órdenes pendientes" value={sum(d.orders, ['pendiente_planificacion', 'pendiente_autorizacion'])} hint="Planificación y autorización" tone="gray" />
        <Stat label="En diagnóstico" value={d.orders.en_diagnostico ?? 0} tone="blue" />
        <Stat label="En reparación" value={sum(d.orders, ['en_reparacion', 'en_espera_repuestos', 'en_revision_final'])} hint="Incluye espera de repuestos y revisión final" tone="amber" />
        <Stat label="Finalizadas" value={d.orders.finalizada ?? 0} hint={`${d.orders.entregada ?? 0} entregadas`} tone="green" />
      </div>
      <Card title="Detalle por estado">
        <div className="chips">
          {ORDER_STATUS_KEYS.map((k: OrderStatus) => (
            <span key={k} className="chip">{ORDER_STATUS[k].label}: <strong>{d.orders[k] ?? 0}</strong></span>
          ))}
        </div>
      </Card>

      {(role === 'admin' || role === 'jefe_taller') && (
        <>
          <h2 className="section-title">Trabajos</h2>
          <div className="stats">
            <Stat label="Trabajos pendientes" value={sum(d.items, ['pendiente_asignacion', 'asignado', 'rechazado'])} hint="Sin asignar, asignados o devueltos" tone="gray" />
            <Stat label="Trabajos en proceso" value={d.items.en_proceso ?? 0} tone="amber" />
            <Stat label="En espera" value={d.items.en_espera ?? 0} tone="violet" />
            <Stat label="Finalizados" value={d.items.finalizado ?? 0} tone="green" />
          </div>
          <Card title="Trabajos por técnico">
            {d.perTech.length === 0 ? <p className="muted">Todavía no hay trabajos asignados.</p> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Técnico</th><th className="num">Pendientes</th><th className="num">En proceso</th><th className="num">Finalizados</th></tr></thead>
                  <tbody>
                    {d.perTech.map((t) => (
                      <tr key={t.name}><td>{t.name}</td><td className="num">{t.pending}</td><td className="num">{t.inProgress}</td><td className="num">{t.done}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted small" style={{ marginTop: 8 }}>Cuenta solo las asignaciones vigentes (no incluye técnicos retirados).</p>
          </Card>
          <Card title="Estado de los trabajos">
            <div className="chips">
              {itemKeys.map((k) => <span key={k} className="chip">{ITEM_STATUS[k].label}: <strong>{d.items[k] ?? 0}</strong></span>)}
            </div>
          </Card>
        </>
      )}

      <h2 className="section-title">Cotizaciones</h2>
      <div className="stats">
        {quoteKeys.map((k) => <Stat key={k} label={QUOTE_STATUS[k].label} value={d.quotes[k] ?? 0} />)}
        <Stat label="Total aprobado" value={fmtMoney(d.quotesApprovedTotal)} tone="green" />
      </div>

      {role === 'admin' && (
        <>
          <h2 className="section-title">Cobros</h2>
          <div className="stats">
            <Stat label="Pagos recibidos" value={fmtMoney(d.paymentsTotal)} tone="green" />
            <Stat label="Saldos pendientes" value={fmtMoney(d.balanceTotal)} hint="Sobre cotizaciones aprobadas" tone="red" />
          </div>
        </>
      )}
    </>
  )
}

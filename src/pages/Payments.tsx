import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Empty, ErrorBox, PageHeader, Spinner } from '../components/ui'
import { PaymentModal } from '../components/PaymentModal'
import { useLoad } from '../hooks/useLoad'
import { listBalances, listPayments } from '../services/payments'
import { PAYMENT_METHODS } from '../lib/constants'
import { fmtDate, fmtMoney, orderLabel } from '../lib/format'

export default function Payments() {
  const bal = useLoad(listBalances, [])
  const pays = useLoad(() => listPayments(), [])
  const [open, setOpen] = useState(false)
  const totals = useMemo(() => {
    const b = bal.data ?? []
    return {
      approved: b.reduce((s, x) => s + x.approved_total, 0),
      paid: b.reduce((s, x) => s + x.paid_total, 0),
      pending: b.reduce((s, x) => s + Math.max(0, x.balance), 0),
    }
  }, [bal.data])
  const reloadAll = () => { void bal.reload(); void pays.reload() }

  return (
    <>
      <PageHeader title="Cobros y pagos" subtitle="Pagos registrados y saldos de las órdenes con cotización aprobada."
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)} disabled={(bal.data ?? []).length === 0}>Registrar pago</button>} />
      <div className="stats">
        <div className="stat"><div className="stat-value">{fmtMoney(totals.approved)}</div><div className="stat-label">Total aprobado</div></div>
        <div className="stat stat-green"><div className="stat-value">{fmtMoney(totals.paid)}</div><div className="stat-label">Total cobrado</div></div>
        <div className="stat stat-red"><div className="stat-value">{fmtMoney(totals.pending)}</div><div className="stat-label">Saldos pendientes</div></div>
      </div>

      <Card title="Saldos por orden">
        {bal.loading && !bal.data ? <Spinner /> : bal.error ? <ErrorBox text={bal.error} onRetry={() => void bal.reload()} /> : (bal.data ?? []).length === 0 ? (
          <Empty text="Todavía no hay órdenes con cotización aprobada." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Orden</th><th className="num">Aprobado</th><th className="num">Pagado</th><th className="num">Saldo</th><th /></tr></thead>
              <tbody>
                {bal.data!.map((b) => (
                  <tr key={b.order_id}>
                    <td><strong>{orderLabel(b.order_number)}</strong></td>
                    <td className="num">{fmtMoney(b.approved_total)}</td>
                    <td className="num">{fmtMoney(b.paid_total)}</td>
                    <td className="num"><strong>{fmtMoney(b.balance)}</strong></td>
                    <td className="row-actions"><Link className="btn btn-sm" to={`/ordenes/${b.order_id}`}>Ver orden</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Historial de pagos">
        {pays.loading && !pays.data ? <Spinner /> : pays.error ? <ErrorBox text={pays.error} onRetry={() => void pays.reload()} /> : (pays.data ?? []).length === 0 ? (
          <Empty text="Sin pagos registrados." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Fecha</th><th>Orden</th><th className="num">Importe</th><th>Método</th><th>Referencia</th><th>Registró</th></tr></thead>
              <tbody>
                {pays.data!.map((p) => (
                  <tr key={p.id}>
                    <td>{fmtDate(p.payment_date)}</td><td>{orderLabel(p.order?.order_number)}</td>
                    <td className="num">{fmtMoney(p.amount)}</td><td>{PAYMENT_METHODS[p.method]}</td>
                    <td>{p.reference ?? '—'}</td><td>{p.creator?.full_name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open && (
        <PaymentModal
          orders={(bal.data ?? []).map((b) => ({ id: b.order_id, label: `${orderLabel(b.order_number)} — saldo ${fmtMoney(b.balance)}`, balance: b.balance }))}
          onClose={() => setOpen(false)}
          onDone={() => { setOpen(false); reloadAll() }}
        />
      )}
    </>
  )
}

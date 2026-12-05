import { useState } from 'react'
import { Field, Modal } from './ui'
import { useUI } from '../hooks/useUI'
import { createPayment } from '../services/payments'
import { PAYMENT_METHODS } from '../lib/constants'
import { emptyToNull, fmtMoney, todayISO } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { PaymentMethod } from '../types'

interface OrderOpt { id: string; label: string; balance?: number }

export function PaymentModal({ orders, defaultOrderId, onClose, onDone }: {
  orders: OrderOpt[]; defaultOrderId?: string; onClose: () => void; onDone: () => void
}) {
  const ui = useUI()
  const [orderId, setOrderId] = useState(defaultOrderId ?? orders[0]?.id ?? '')
  const [date, setDate] = useState(todayISO())
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('efectivo')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const current = orders.find((o) => o.id === orderId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(amount)
    if (!(n > 0)) { ui.error('El importe debe ser mayor que cero.'); return }
    if (current?.balance !== undefined && n > current.balance + 0.005) {
      const ok = await ui.confirm(
        `El importe (${fmtMoney(n)}) supera el saldo pendiente (${fmtMoney(current.balance)}). ¿Registrar de todos modos?`,
        { confirmLabel: 'Registrar' },
      )
      if (!ok) return
    }
    setBusy(true)
    try {
      await createPayment({
        order_id: orderId, payment_date: date, amount: n, method,
        reference: emptyToNull(reference), notes: emptyToNull(notes),
      })
      ui.success('Pago registrado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title="Registrar pago" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Orden de trabajo" wide hint={current?.balance !== undefined ? `Saldo pendiente: ${fmtMoney(current.balance)}` : undefined}>
          <select className="input" value={orderId} onChange={(e) => setOrderId(e.target.value)} required disabled={Boolean(defaultOrderId)}>
            {orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Fecha del pago">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Importe">
          <input className="input" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <Field label="Método de pago">
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Referencia (opcional)">
          <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />
        </Field>
        <Field label="Observaciones (opcional)" wide>
          <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Registrar pago'}</button>
        </div>
      </form>
    </Modal>
  )
}

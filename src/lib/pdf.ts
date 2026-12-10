import { jsPDF } from 'jspdf'
import { CURRENCY, ITEM_STATUS, WORKSHOP } from './constants'
import { fmtDate, fmtNum, orderLabel } from './format'
import type { ItemStatus } from '../types'

export interface ReportPdfData {
  orderNumber: number
  entryDate: string
  finishedDate: string | null
  client: { name: string; phone: string | null }
  truck: { plate: string; brand: string; model: string; year: number | null; truck_type: string | null }
  entryMileage: number | null
  reportedProblem: string
  diagnosisPerformed: string | null
  items: { description: string; specialty: string | null; status: ItemStatus; result: string | null; price: number | null; technicians: string[] }[]
  parts: { description: string; quantity: number; unit_price: number | null; amount: number; item: string }[]
  technicians: string[]
  finalObservations: string | null
  recommendations: string | null
}

const INK: [number, number, number] = [27, 35, 43]
const AMBER: [number, number, number] = [240, 165, 0]
const GRAY: [number, number, number] = [91, 107, 122]

function money(n: number | null): string {
  if (n === null || n === undefined) return '—'
  return `${CURRENCY} ${Number(n).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function buildReportPdf(d: ReportPdfData): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const H = 297
  const M = 15
  const CW = W - M * 2
  let y = 0

  const newPage = () => { doc.addPage(); y = M + 4 }
  const need = (h: number) => { if (y + h > H - 18) newPage() }

  // Encabezado
  doc.setFillColor(...INK)
  doc.rect(0, 0, W, 30, 'F')
  doc.setFillColor(...AMBER)
  doc.rect(0, 30, W, 2.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(WORKSHOP.name, M, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const sub = [WORKSHOP.subtitle, WORKSHOP.address, WORKSHOP.phone].filter(Boolean).join('  ·  ')
  if (sub) doc.text(sub, M, 19)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('INFORME TÉCNICO DE REPARACIÓN', M, 26)
  doc.setFontSize(14)
  doc.text(orderLabel(d.orderNumber), W - M, 14, { align: 'right' })
  y = 40

  const heading = (t: string) => {
    need(14)
    doc.setTextColor(...INK)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(t, M, y)
    doc.setDrawColor(...AMBER)
    doc.setLineWidth(0.6)
    doc.line(M, y + 1.6, M + 22, y + 1.6)
    y += 7
  }

  const pairs = (rows: [string, string][], cols = 2) => {
    const colW = CW / cols
    doc.setFontSize(9.5)
    for (let i = 0; i < rows.length; i += cols) {
      need(10)
      let maxH = 0
      for (let c = 0; c < cols && i + c < rows.length; c++) {
        const [k, v] = rows[i + c]
        const x = M + c * colW
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...GRAY)
        doc.text(k, x, y)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...INK)
        const lines = doc.splitTextToSize(v || '—', colW - 4) as string[]
        doc.text(lines, x, y + 4.5)
        maxH = Math.max(maxH, lines.length * 4.4 + 4.5)
      }
      y += maxH + 2.5
    }
    y += 1
  }

  const paragraph = (text: string | null) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...INK)
    const lines = doc.splitTextToSize(text && text.trim() ? text : '—', CW) as string[]
    for (const line of lines) {
      need(5)
      doc.text(line, M, y)
      y += 4.6
    }
    y += 3
  }

  const table = (headers: string[], widths: number[], rows: string[][], rightCols: number[] = []) => {
    const total = widths.reduce((a, b) => a + b, 0)
    const w = widths.map((x) => (x / total) * CW)
    const drawHeader = () => {
      doc.setFillColor(233, 237, 241)
      doc.rect(M, y - 4, CW, 7, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...INK)
      let x = M
      headers.forEach((h, i) => {
        if (rightCols.includes(i)) doc.text(h, x + w[i] - 1.5, y, { align: 'right' })
        else doc.text(h, x + 1.5, y)
        x += w[i]
      })
      y += 5
    }
    need(16)
    drawHeader()
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    for (const r of rows) {
      const cellLines = r.map((c, i) => doc.splitTextToSize(c || '—', w[i] - 3) as string[])
      const h = Math.max(...cellLines.map((l) => l.length)) * 4.2 + 2.5
      if (y + h > H - 18) { newPage(); drawHeader(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8) }
      let x = M
      doc.setTextColor(...INK)
      cellLines.forEach((lines, i) => {
        if (rightCols.includes(i)) doc.text(lines, x + w[i] - 1.5, y, { align: 'right' })
        else doc.text(lines, x + 1.5, y)
        x += w[i]
      })
      doc.setDrawColor(213, 220, 227)
      doc.setLineWidth(0.2)
      doc.line(M, y + h - 3.2, M + CW, y + h - 3.2)
      y += h
    }
    y += 3
  }

  heading('Datos de la orden')
  pairs([
    ['Número de orden', orderLabel(d.orderNumber)],
    ['Fecha de ingreso', fmtDate(d.entryDate)],
    ['Fecha de finalización', fmtDate(d.finishedDate)],
    ['Kilometraje de ingreso', d.entryMileage === null ? '—' : `${fmtNum(d.entryMileage)} km`],
  ])

  heading('Cliente')
  pairs([
    ['Nombre / razón social', d.client.name],
    ['Teléfono', d.client.phone ?? '—'],
  ])

  heading('Camión')
  pairs([
    ['Placa', d.truck.plate],
    ['Marca y modelo', `${d.truck.brand} ${d.truck.model}`],
    ['Año', d.truck.year ? String(d.truck.year) : '—'],
    ['Tipo', d.truck.truck_type ?? '—'],
  ])

  heading('Problema reportado')
  paragraph(d.reportedProblem)
  heading('Diagnóstico realizado')
  paragraph(d.diagnosisPerformed)

  heading('Trabajos ejecutados')
  if (d.items.length === 0) paragraph('No se registraron trabajos.')
  else
  {
    table(
      ['Trabajo', 'Especialidad', 'Técnicos', 'Estado', 'Resultado', 'Precio'],
      [30, 15, 17, 13, 27, 14],
      d.items.map((i) => [
        i.description,
        i.specialty ?? '—',
        i.technicians.join(', ') || '—',
        ITEM_STATUS[i.status].label,
        i.result ?? '—',
        money(i.price),
      ]),
      [5],
    )
    const jobsSum = d.items.reduce((s, i) => s + Number(i.price ?? 0), 0)
    need(8)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...INK)
    doc.text(`Total trabajos: ${money(jobsSum)}`, W - M, y, { align: 'right' })
    y += 7
  }

  heading('Repuestos utilizados')
  if (d.parts.length === 0) paragraph('No se registraron repuestos.')
  else {
    table(
      ['Descripción', 'Trabajo', 'Cant.', 'P. unit.', 'Importe'],
      [38, 28, 10, 16, 18],
      d.parts.map((p) => [p.description, p.item, String(p.quantity), money(p.unit_price), money(p.amount)]),
      [2, 3, 4],
    )
    const sum = d.parts.reduce((s, p) => s + Number(p.amount), 0)
    need(8)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.text(`Total repuestos: ${money(sum)}`, W - M, y, { align: 'right' })
    y += 7
  }

  {
    const grand = d.items.reduce((s, i) => s + Number(i.price ?? 0), 0) + d.parts.reduce((s, p) => s + Number(p.amount), 0)
    need(10)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...INK)
    doc.text(`TOTAL GENERAL: ${money(grand)}`, W - M, y, { align: 'right' })
    y += 8
  }

  heading('Técnicos responsables')
  paragraph(d.technicians.length ? d.technicians.join(', ') : '—')
  heading('Observaciones finales')
  paragraph(d.finalObservations)
  heading('Recomendaciones')
  paragraph(d.recommendations)

  // Pie de página con numeración
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GRAY)
    doc.text(`${WORKSHOP.name} · ${orderLabel(d.orderNumber)}`, M, H - 8)
    doc.text(`Página ${p} de ${pages}`, W - M, H - 8, { align: 'right' })
  }
  return doc
}

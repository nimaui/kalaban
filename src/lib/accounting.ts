import { INVOICE_TYPES, isEffective, METHOD_LABEL, orderTotals, TYPE_LABEL, type Order, type State } from './db'

/** علامت اثر فاکتور روی مانده‌ی مشتری: فروش و مرجوعی خرید + ، خرید و مرجوعی فروش − */
export const orderSign = (t: Order['type']) => (t === 'sale' || t === 'purchase_return' ? 1 : -1)

/** مانده‌ی مشتری قبل از یک لحظه (مثبت = مشتری بدهکار است). فاکتور و پرداخت‌های متصل به skipOrderId حساب نمی‌شوند. */
export function balanceBefore(s: State, customerId: string, cut: number, skipOrderId?: string) {
  let b = 0
  for (const o of s.orders) {
    if (o.customerId !== customerId || o.id === skipOrderId || !isEffective(o.status) || !INVOICE_TYPES.includes(o.type)) continue
    if (o.date < cut) b += orderTotals(o).total * orderSign(o.type)
  }
  for (const p of s.payments) {
    if (p.customerId !== customerId || (skipOrderId && p.orderId === skipOrderId)) continue
    if (p.date < cut) b += p.direction === 'receive' ? -p.amount : p.amount
  }
  return b
}

/** سه مانده‌ی پایین فاکتور: قبلی، این فاکتور، و جمع */
export function invoiceBalances(s: State, o: Order) {
  const prev = o.customerId ? balanceBefore(s, o.customerId, o.date, o.id) : 0
  const linked = s.payments.filter((p) => p.orderId === o.id).reduce((a, p) => a + (p.direction === 'receive' ? -p.amount : p.amount), 0)
  const thisBal = orderSign(o.type) * orderTotals(o).total + linked
  return { prev, thisBal, after: prev + thisBal }
}

export interface StatementRow { date: number; desc: string; no: string; debit: number; credit: number; note: string }
/** ردیف‌های صورتحساب مشتری از تاریخ from به بعد؛ open = «مانده از قبل» */
export function statement(s: State, customerId: string, from: number) {
  const rows: StatementRow[] = []
  for (const o of s.orders) {
    if (o.customerId !== customerId || !isEffective(o.status) || !INVOICE_TYPES.includes(o.type) || o.date < from) continue
    const amt = orderTotals(o).total
    const sg = orderSign(o.type)
    rows.push({ date: o.date, desc: `فاکتور ${TYPE_LABEL[o.type]} ${o.number}`, no: o.code ?? '', debit: sg > 0 ? amt : 0, credit: sg < 0 ? amt : 0, note: o.note })
  }
  for (const p of s.payments) {
    if (p.customerId !== customerId || p.date < from) continue
    rows.push({ date: p.date, desc: `---- ${p.direction === 'receive' ? 'دریافت' : 'پرداخت'} ${METHOD_LABEL[p.method]}${p.orderId ? '' : ' علی الحساب'}`, no: '', debit: p.direction === 'pay' ? p.amount : 0, credit: p.direction === 'receive' ? p.amount : 0, note: p.note })
  }
  rows.sort((a, b) => a.date - b.date)
  const open = balanceBefore(s, customerId, from)
  const end = open + rows.reduce((a, r) => a + r.debit - r.credit, 0)
  return { open, rows, end }
}

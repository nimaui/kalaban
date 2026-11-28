import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Empty, Group, Page, Row } from '@/components/ui-kit'
import { Chip } from './Products'
import { balanceOf, isEffective, itemQty, itemTotal, orderTotal, stockOf, useDb, type Order, type State } from '@/lib/db'
import { fromJ, jMonthKey, jMonthLabel, money, num, toJ } from '@/lib/format'

type Range = 'today' | '7' | '30' | 'month' | 'year' | 'all'
const DAY = 864e5

const sales = (s: State, from: number) => s.orders.filter((o) => o.type === 'sale' && isEffective(o.status) && o.date >= from)
const costKnown = (s: State, o: Order) => o.items.every((i) => s.products.some((p) => p.id === i.productId))
const costOf = (s: State, o: Order) => o.items.reduce((a, i) => a + itemQty(i) * (s.products.find((p) => p.id === i.productId)?.buyPrice ?? 0), 0)

function Bars({ data }: { data: { label: string; v: number }[] }) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.v)))
  return (
    <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]">
      {data.map((d) => (
        <div key={d.label} className="grid grid-cols-[4.5rem_1fr_5.5rem] items-center gap-2 text-xs">
          <span className="text-muted-foreground">{d.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-black/[0.05]"><div className={`h-full rounded-full ${d.v < 0 ? 'bg-red-400' : 'bg-foreground'}`} style={{ width: `${(Math.abs(d.v) / max) * 100}%`, transition: 'width .6s cubic-bezier(.2,.8,.2,1)' }} /></div>
          <b className="text-left tabular-nums">{money(d.v)}</b>
        </div>
      ))}
    </div>
  )
}

export function ReportsPage() {
  const s = useDb((x) => x)
  const nav = useNavigate()
  const [tab, setTab] = useState<'sales' | 'profit' | 'products' | 'customers' | 'stock' | 'cash'>('sales')
  const [range, setRange] = useState<Range>('30')
  const from = useMemo(() => {
    const d = new Date(); d.setHours(0, 0, 0, 0)
    if (range === 'all') return 0
    if (range === 'today') return d.getTime()
    if (range === 'month') { const j = toJ(Date.now()); return fromJ(j.jy, j.jm, 1) }
    if (range === 'year') { const j = toJ(Date.now()); return fromJ(j.jy, 1, 1) }
    return Date.now() - Number(range) * DAY
  }, [range])
  const cur = s.settings.currency

  const monthly = useMemo(() => {
    const m = new Map<number, { rev: number; profit: number }>()
    for (const o of sales(s, from)) {
      const k = jMonthKey(o.date); const r = m.get(k) ?? { rev: 0, profit: 0 }
      r.rev += orderTotal(o)
      if (costKnown(s, o)) r.profit += orderTotal(o) - costOf(s, o) // فاکتورهای بدون اقلام مشخص در سود نیامده‌اند
      m.set(k, r)
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [s, from])
  const totals = monthly.reduce((a, [, v]) => ({ rev: a.rev + v.rev, profit: a.profit + v.profit }), { rev: 0, profit: 0 })

  const unknownCost = useMemo(() => sales(s, from).filter((o) => !costKnown(s, o)).length, [s, from])
  const top = useMemo(() => {
    const m = new Map<string, { name: string; qty: number; rev: number }>()
    for (const o of sales(s, from)) for (const i of o.items) {
      const r = m.get(i.productId) ?? { name: i.name, qty: 0, rev: 0 }; r.qty += i.qty; r.rev += itemTotal(i); m.set(i.productId, r)
    }
    return [...m.values()].sort((a, b) => b.rev - a.rev).slice(0, 15)
  }, [s, from])

  const custs = useMemo(() => s.customers.map((c) => ({ c, b: balanceOf(s, c.id) })).filter((x) => Math.round(x.b) !== 0).sort((a, b) => b.b - a.b), [s])
  const stockRows = useMemo(() => s.products.filter((p) => !p.archived).map((p) => ({ p, q: stockOf(s, p.id) })), [s])
  const stockValue = stockRows.reduce((a, r) => a + Math.max(0, r.q) * r.p.buyPrice, 0)

  const cash = useMemo(() => {
    const m = new Map<number, { r: number; p: number }>()
    for (const x of s.payments.filter((p) => p.date >= from)) {
      const k = jMonthKey(x.date); const v = m.get(k) ?? { r: 0, p: 0 }
      if (x.direction === 'receive') v.r += x.amount; else v.p += x.amount; m.set(k, v)
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [s, from])

  const tabs = [['sales', 'فروش'], ['profit', 'سود'], ['products', 'کالاها'], ['customers', 'مانده مشتری‌ها'], ['stock', 'موجودی انبار'], ['cash', 'دریافت و پرداخت']] as const
  const useRange = ['sales', 'profit', 'products', 'cash'].includes(tab)

  return (
    <Page title="گزارشات">
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">{tabs.map(([k, l]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}</div>
      {useRange && (
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {([['today', 'امروز'], ['7', '۷ روز گذشته'], ['30', '۳۰ روز گذشته'], ['month', 'ماه جاری'], ['year', 'سال جاری'], ['all', 'همه']] as const).map(([k, l]) => (
            <Chip key={k} active={range === k} onClick={() => setRange(k)}>{l}</Chip>
          ))}
        </div>
      )}

      {tab === 'sales' && <>
        <Summary items={[['جمع فروش', money(totals.rev)], ['تعداد فاکتور', num(sales(s, from).length)]]} cur={cur} />
        {monthly.length ? <Group title="فروش ماهانه"><Bars data={monthly.map(([k, v]) => ({ label: jMonthLabel(k), v: v.rev }))} /></Group> : <Empty title="فروشی در این بازه نیست" />}
      </>}
      {tab === 'profit' && <>
        <Summary items={[['سود ناخالص', money(totals.profit)], ['فاکتور با اقلام نامشخص (در سود نیامده)', num(unknownCost)]]} cur={cur} />
        {monthly.length ? <Group title="سود ماهانه (فروش − بهای خرید)"><Bars data={monthly.map(([k, v]) => ({ label: jMonthLabel(k), v: v.profit }))} /></Group> : <Empty title="داده‌ای نیست" />}
      </>}
      {tab === 'products' && <Group title="پرفروش‌ترین کالاها">
        {top.length === 0 && <Empty title="فروشی در این بازه نیست" />}
        {top.map((t, i) => <Row key={i}><div className="min-w-0 flex-1"><p className="truncate font-medium">{t.name}</p><p className="text-xs text-muted-foreground">{num(t.qty)} واحد</p></div><b className="text-[13px] tabular-nums">{money(t.rev)}</b></Row>)}
      </Group>}
      {tab === 'customers' && <>
        <Summary items={[['جمع طلب از مشتری‌ها', money(custs.filter((x) => x.b > 0).reduce((a, x) => a + x.b, 0))], ['جمع بدهی به مشتری‌ها', money(-custs.filter((x) => x.b < 0).reduce((a, x) => a + x.b, 0))]]} cur={cur} />
        <Group>
          {custs.length === 0 && <Empty title="همه‌ی حساب‌ها تسویه است" />}
          {custs.map(({ c, b }) => <Row key={c.id} onClick={() => nav(`/customers/${c.id}`)}><span className="flex-1 font-medium">{c.name}</span><b className={`text-[13px] tabular-nums ${b > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{money(Math.abs(b))} <span className="text-[11px] font-normal text-muted-foreground">{b > 0 ? 'بدهکار' : 'بستانکار'}</span></b></Row>)}
        </Group>
      </>}
      {tab === 'stock' && <>
        <Button size="sm" variant="secondary" className="mb-3 rounded-full" onClick={() => nav('/reports/stock-print')}>خروجی PDF و چاپ</Button>
        <Summary items={[['ارزش موجودی (به قیمت خرید)', money(stockValue)], ['کالای کم‌موجود', num(stockRows.filter((r) => r.q <= r.p.minStock).length)]]} cur={cur} />
        <Group>
          {stockRows.length === 0 && <Empty title="کالایی ثبت نشده" />}
          {stockRows.sort((a, b) => a.q - b.q).map(({ p, q }) => <Row key={p.id} onClick={() => nav(`/products/${p.id}/card`)}><span className="flex-1 truncate font-medium">{p.name}</span><b className={`tabular-nums ${q <= p.minStock ? 'text-red-600' : ''}`}>{num(q)} <span className="text-xs font-normal text-muted-foreground">{p.unit}</span></b></Row>)}
        </Group>
      </>}
      {tab === 'cash' && (cash.length === 0 ? <Empty title="تراکنشی در این بازه نیست" /> : <>
        <Group title="دریافتی ماهانه"><Bars data={cash.map(([k, v]) => ({ label: jMonthLabel(k), v: v.r }))} /></Group>
        <Group title="پرداختی ماهانه"><Bars data={cash.map(([k, v]) => ({ label: jMonthLabel(k), v: v.p }))} /></Group>
      </>)}
    </Page>
  )
}

export function Summary({ items, cur }: { items: [string, string][]; cur: string }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]">
          <p className="text-xs text-muted-foreground">{k}</p>
          <p className="mt-1 text-[17px] font-semibold tabular-nums tracking-tight">{v}</p>
          <p className="text-[11px] text-muted-foreground">{cur}</p>
        </div>
      ))}
    </div>
  )
}

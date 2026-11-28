import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Empty, Group, Page, Picker, Row } from '@/components/ui-kit'
import { StatusBadge } from './Orders'
import { Chip } from './Products'
import { isEffective, isStockType, itemQty, put, STOCK_TYPES, stockOf, TYPE_LABEL, uid, useDb, type OrderType } from '@/lib/db'
import { fdate, num } from '@/lib/format'

/** انبار: موجودی کالاها + ورود و خروج‌ها (در اپ اصلی همه از نوع فاکتور هستند) */
export function StockPage() {
  const nav = useNavigate()
  const state = useDb((s) => s)
  const [wh, setWh] = useState('')
  const [pick, setPick] = useState(false)
  const moves = useMemo(() => state.orders.filter((o) => isStockType(o.type)).sort((a, b) => b.date - a.date).slice(0, 40), [state.orders])
  const [newWh, setNewWh] = useState('')
  return (
    <Page title="انبار" actions={<Button size="sm" className="rounded-full" onClick={() => setPick(true)}><Plus className="size-4" />ورود / خروج</Button>}>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={!wh} onClick={() => setWh('')}>همه انبارها</Chip>
        {state.warehouses.map((w) => <Chip key={w.id} active={wh === w.id} onClick={() => setWh(w.id)}>{w.name}</Chip>)}
      </div>
      <Group title="موجودی کالاها">
        {state.products.filter((p) => !p.archived).length === 0 && <Empty title="کالایی ثبت نشده" />}
        {state.products.filter((p) => !p.archived).map((p) => {
          const q = stockOf(state, p.id, wh || undefined)
          return (
            <Row key={p.id} onClick={() => nav(`/products/${p.id}/card`)}>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p>{p.location && <p className="text-xs text-muted-foreground">{p.location}</p>}</div>
              <b className={`tabular-nums ${q <= p.minStock ? 'text-red-600' : ''}`}>{num(q)} <span className="text-xs font-normal text-muted-foreground">{p.unit}</span></b>
            </Row>
          )
        })}
      </Group>
      <Group title="آخرین ورود و خروج‌ها">
        {moves.length === 0 && <p className="px-1 text-xs text-muted-foreground">هنوز موردی ثبت نشده</p>}
        {moves.map((o) => (
          <Row key={o.id} onClick={() => nav(`/orders/${o.id}`)}>
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{TYPE_LABEL[o.type]} {o.code}</p><p className="text-xs text-muted-foreground">{o.items.map((i) => i.name).join('، ')} · {fdate(o.date)}</p></div>
            <StatusBadge s={o.status} t={o.type} />
          </Row>
        ))}
      </Group>
      <Group title="انبارها">
        {state.warehouses.map((w) => <Row key={w.id}><span>{w.name}</span></Row>)}
        <div className="flex gap-2"><Input className="h-10 rounded-xl" placeholder="انبار جدید" value={newWh} onChange={(e) => setNewWh(e.target.value)} /><Button variant="secondary" onClick={async () => { if (newWh.trim()) { await put('warehouses', { id: uid(), name: newWh.trim() }); setNewWh('') } }}>افزودن</Button></div>
      </Group>
      <Picker open={pick} onOpenChange={setPick} title="نوع عملیات" items={STOCK_TYPES.map((t) => ({ id: t }))} match={() => true}
        render={(i) => <span className="font-medium">{TYPE_LABEL[i.id as OrderType]}</span>} onPick={(i) => nav(`/orders/new?type=${i.id}`)} />
    </Page>
  )
}

/** کاردکس: گردش یک کالا */
export function Kardex() {
  const { id } = useParams()
  const state = useDb((s) => s)
  const p = state.products.find((x) => x.id === id)
  const rows = useMemo(() => {
    if (!p) return []
    const r: { date: number; label: string; qty: number }[] = []
    state.movements.filter((m) => m.productId === p.id).forEach((m) => r.push({ date: m.date, label: 'تعدیل دستی', qty: m.qty }))
    state.orders.filter((o) => isEffective(o.status)).forEach((o) => o.items.filter((i) => i.productId === p.id).forEach((i) => {
      const sign = ['purchase', 'sale_return', 'inc', 'audit'].includes(o.type) ? 1 : -1
      r.push({ date: o.date, label: `${TYPE_LABEL[o.type]} ${o.code ?? num(o.number)}`, qty: itemQty(i) * sign })
    }))
    r.sort((a, b) => a.date - b.date)
    let bal = 0
    return r.map((x) => ({ ...x, bal: (bal += x.qty) })).reverse()
  }, [state, p])
  if (!p) return <Page title="کاردکس" back><Empty title="کالا پیدا نشد" /></Page>
  return (
    <Page title={`کاردکس ${p.name}`} back>
      {rows.length === 0 ? <Empty title="گردشی ثبت نشده" /> : (
        <div className="space-y-2">
          {rows.map((r, i) => (
            <Row key={i}>
              <div className="min-w-0 flex-1"><p className="truncate">{r.label}</p><p className="text-xs text-muted-foreground">{fdate(r.date)}</p></div>
              <b className={`w-14 text-left tabular-nums ${r.qty > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{r.qty > 0 ? '+' : ''}{num(r.qty)}</b>
              <span className="w-14 text-left text-xs text-muted-foreground tabular-nums">{num(r.bal)}</span>
            </Row>
          ))}
        </div>
      )}
    </Page>
  )
}

import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Phone, Plus, Star, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Empty, Field, Group, Page, Row, SearchBar } from '@/components/ui-kit'
import { Chip } from './Products'
import { orderRef, StatusBadge } from './Orders'
import { balanceOf, orderTotal, put, remove, TYPE_LABEL, uid, useDb, type Customer } from '@/lib/db'
import { fdate, money, num } from '@/lib/format'

export function BalanceText({ v, cur }: { v: number; cur: string }) {
  if (Math.round(v) === 0) return <span className="text-xs text-muted-foreground">تسویه</span>
  return (
    <span className="text-left">
      <b className={`block text-[13px] tabular-nums ${v > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{money(Math.abs(v))}</b>
      <span className="text-[11px] text-muted-foreground">{v > 0 ? 'بدهکار' : 'بستانکار'} · {cur}</span>
    </span>
  )
}

export function CustomersPage() {
  const nav = useNavigate()
  const state = useDb((s) => s)
  const [q, setQ] = useState('')
  const [f, setF] = useState<'all' | 'debt' | 'credit' | 'star'>('all')
  const list = useMemo(() => state.customers
    .filter((c) => !q || [c.name, c.phone, c.city].some((x) => x.includes(q)))
    .map((c) => ({ c, b: balanceOf(state, c.id) }))
    .filter(({ c, b }) => f === 'all' || (f === 'debt' && b > 0) || (f === 'credit' && b < 0) || (f === 'star' && c.starred))
    .sort((a, b) => Math.abs(b.b) - Math.abs(a.b)), [state, q, f])
  return (
    <Page title="مشتری‌ها" sub={`${num(state.customers.length)} مشتری`} actions={<Button size="sm" className="rounded-full" onClick={() => nav('/customers/new')}><Plus className="size-4" />مشتری جدید</Button>}>
      <SearchBar value={q} onChange={setQ} placeholder="نام، تلفن یا شهر" />
      <div className="mb-3 flex gap-2">
        <Chip active={f === 'all'} onClick={() => setF('all')}>همه</Chip>
        <Chip active={f === 'debt'} onClick={() => setF('debt')}>بدهکار</Chip>
        <Chip active={f === 'credit'} onClick={() => setF('credit')}>بستانکار</Chip>
        <Chip active={f === 'star'} onClick={() => setF('star')}>ستاره‌دار</Chip>
      </div>
      {list.length === 0 ? <Empty title="مشتری‌ای پیدا نشد" action={<Button size="sm" onClick={() => nav('/customers/new')}>ثبت مشتری</Button>} /> : (
        <div className="space-y-2">
          {list.map(({ c, b }) => (
            <Row key={c.id} onClick={() => nav(`/customers/${c.id}`)}>
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-black/[0.05] text-sm font-medium">{c.name.slice(0, 1)}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}{c.starred && <Star className="mr-1 inline size-3 fill-amber-400 text-amber-400" />}</p>
                <p className="truncate text-xs text-muted-foreground">{c.phone || c.city || '—'}</p>
              </div>
              <BalanceText v={b} cur={state.settings.currency} />
            </Row>
          ))}
        </div>
      )}
    </Page>
  )
}

export function CustomerDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const c = state.customers.find((x) => x.id === id)
  if (!c) return <Page title="مشتری" back="/customers"><Empty title="مشتری پیدا نشد" /></Page>
  const bal = balanceOf(state, c.id)
  const orders = state.orders.filter((o) => o.customerId === c.id).sort((a, b) => b.date - a.date)
  const pays = state.payments.filter((p) => p.customerId === c.id).sort((a, b) => b.date - a.date)
  const cur = state.settings.currency
  return (
    <Page title={c.name} back="/customers" actions={<Button variant="ghost" size="sm" onClick={() => nav(`/customers/${c.id}/edit`)}>ویرایش</Button>}>
      <div className="mb-5 rounded-3xl bg-foreground p-5 text-background">
        <p className="text-xs opacity-60">{bal > 0 ? 'بدهکار به شما' : bal < 0 ? 'بستانکار از شما' : 'مانده حساب'}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{money(Math.abs(bal))} <span className="text-xs font-normal opacity-60">{cur}</span></p>
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="secondary" className="rounded-full" onClick={() => nav(`/payments/new?customer=${c.id}&dir=receive`)}>دریافت</Button>
          <Button size="sm" variant="secondary" className="rounded-full" onClick={() => nav(`/payments/new?customer=${c.id}&dir=pay`)}>پرداخت</Button>
          <Button size="sm" variant="secondary" className="rounded-full" onClick={() => nav(`/orders/new?customer=${c.id}`)}>فاکتور</Button>
          <Button size="sm" variant="secondary" className="rounded-full" onClick={() => nav(`/customers/${c.id}/statement`)}>صورتحساب</Button>
        </div>
      </div>
      {(c.phone || c.address) && (
        <Group title="تماس">
          {c.phone && <a href={`tel:${c.phone}`}><Row><Phone className="size-4 text-muted-foreground" /><span dir="ltr" className="tabular-nums">{c.phone}</span></Row></a>}
          {(c.address || c.city) && <Row><span className="text-[13px]">{[c.city, c.address].filter(Boolean).join('، ')}</span></Row>}
        </Group>
      )}
      <Group title="فاکتورها">
        {orders.length === 0 && <p className="px-1 text-xs text-muted-foreground">هنوز فاکتوری ثبت نشده</p>}
        {orders.map((o) => (
          <Row key={o.id} onClick={() => nav(`/orders/${o.id}`)}>
            <div className="flex-1"><p className="font-medium">{TYPE_LABEL[o.type]} · {orderRef(o)}</p><p className="text-xs text-muted-foreground">{fdate(o.date)}</p></div>
            <StatusBadge s={o.status} t={o.type} />
            <b className="w-24 text-left text-[13px] tabular-nums">{money(orderTotal(o))}</b>
          </Row>
        ))}
      </Group>
      <Group title="دریافت و پرداخت‌ها">
        {pays.length === 0 && <p className="px-1 text-xs text-muted-foreground">تراکنشی ثبت نشده</p>}
        {pays.map((p) => (
          <Row key={p.id} onClick={() => nav(`/payments/${p.id}`)}>
            <div className="flex-1"><p className="font-medium">{p.direction === 'receive' ? 'دریافت' : 'پرداخت'}</p><p className="text-xs text-muted-foreground">{fdate(p.date)}</p></div>
            <b className={`text-[13px] tabular-nums ${p.direction === 'receive' ? 'text-emerald-600' : 'text-red-600'}`}>{money(p.amount)}</b>
          </Row>
        ))}
      </Group>
    </Page>
  )
}

export function CustomerForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const existing = state.customers.find((c) => c.id === id)
  const [c, setC] = useState<Customer>(existing ?? { id: uid(), name: '', phone: '', city: '', address: '', note: '', tags: [], starred: false, blocked: false, createdAt: Date.now() })
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => setC((x) => ({ ...x, [k]: v }))
  async function save() {
    if (!c.name.trim()) return toast.error('نام مشتری را وارد کنید')
    await put('customers', { ...c, name: c.name.trim() })
    toast.success('مشتری ذخیره شد')
    nav(existing ? `/customers/${c.id}` : '/customers', { replace: true })
  }
  async function del() {
    if (state.orders.some((o) => o.customerId === c.id) || state.payments.some((p) => p.customerId === c.id))
      return toast.error('این مشتری فاکتور یا تراکنش دارد و حذف نمی‌شود')
    await remove('customers', c.id); toast('مشتری حذف شد'); nav('/customers', { replace: true })
  }
  return (
    <Page title={existing ? 'ویرایش مشتری' : 'مشتری جدید'} back actions={existing && <Button variant="ghost" size="icon" onClick={del} aria-label="حذف"><Trash2 className="size-4 text-red-500" /></Button>}>
      <div className="space-y-4 pb-28">
        <Field label="نام"><Input className="h-10 rounded-xl" value={c.name} onChange={(e) => set('name', e.target.value)} autoFocus={!existing} /></Field>
        <Field label="تلفن همراه"><Input className="h-10 rounded-xl" dir="ltr" inputMode="tel" value={c.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="شهر"><Input className="h-10 rounded-xl" value={c.city} onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label="استان"><Input className="h-10 rounded-xl" value={c.province ?? ''} onChange={(e) => set('province', e.target.value)} /></Field>
        </div>
        <Field label="سطح قیمت">
          <div className="flex gap-2">{([1, 2, 3] as const).map((lv) => <Chip key={lv} active={(c.priceLevel ?? 1) === lv} onClick={() => set('priceLevel', lv)}>{num(lv)}</Chip>)}</div>
        </Field>
        <Field label="آدرس"><Textarea className="min-h-20 rounded-xl" value={c.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="یادداشت"><Textarea className="min-h-16 rounded-xl" value={c.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <div className="flex gap-2">
          <Chip active={c.starred} onClick={() => set('starred', !c.starred)}>ستاره‌دار</Chip>
          <Chip active={c.blocked} onClick={() => set('blocked', !c.blocked)}>مسدود</Chip>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/[0.05] bg-white/80 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl">
        <Button className="mx-auto block h-11 w-full max-w-2xl rounded-2xl" onClick={save}>ذخیره</Button>
      </div>
    </Page>
  )
}

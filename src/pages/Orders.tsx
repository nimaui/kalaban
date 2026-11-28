import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Minus, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Empty, Field, Group, JalaliDate, NumInput, Page, Picker, Row, SearchBar } from '@/components/ui-kit'
import { Chip } from './Products'
import {
  commitNumber, getState, INVOICE_TYPES, isEffective, isStockType, itemQty, itemTotal, nextOrderCode, nextOrderNumber, statusLabel, orderTotal, orderTotals, paidOnOrder, put, remove,
  stockOf, STATUS_LABEL, STATUS_ORDER, TYPE_LABEL, uid, useDb, type Order, type OrderStatus, type OrderType,
} from '@/lib/db'
import { fdate, fdateLong, money, num } from '@/lib/format'

const STATUS_STYLE: Record<OrderStatus, string> = {
  draft: 'bg-black/[0.05] text-foreground/60', proforma: 'bg-amber-50 text-amber-700',
  done: 'bg-emerald-50 text-emerald-700', canceled: 'bg-red-50 text-red-600',
}
export const StatusBadge = ({ s, t }: { s: OrderStatus; t?: OrderType }) => <Badge variant="secondary" className={STATUS_STYLE[s]}>{t ? statusLabel(t, s) : STATUS_LABEL[s]}</Badge>
/** «فاکتور ۲۴۷ · A45» یا «A1» برای اسناد انبار */
export const orderRef = (o: Order) => [isStockType(o.type) ? '' : `فاکتور ${num(o.number)}`, o.code].filter(Boolean).join(' · ')

export function OrdersPage() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const state = useDb((s) => s)
  const [q, setQ] = useState('')
  const [type, setType] = useState<OrderType | ''>('')
  const [status, setStatus] = useState<OrderStatus | ''>((sp.get('status') as OrderStatus) || '')
  const list = useMemo(() => state.orders
    .filter((o) => !type || o.type === type)
    .filter((o) => !status || o.status === status)
    .filter((o) => {
      if (!q) return true
      const cn = state.customers.find((c) => c.id === o.customerId)?.name ?? 'متفرقه'
      return cn.includes(q) || String(o.number).includes(q)
    })
    .sort((a, b) => b.date - a.date || b.number - a.number), [state, q, type, status])
  const [sheet, setSheet] = useState(false)
  return (
    <Page title="فاکتورها" sub={`${num(state.orders.length)} سند`} >
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(['draft', 'proforma', 'canceled', 'done'] as OrderStatus[]).map((st) => (
          <button key={st} onClick={() => setStatus(status === st ? '' : st)} className={`flex items-center justify-between rounded-2xl px-4 py-3 text-right ring-1 transition-transform active:scale-[0.98] ${status === st ? 'bg-foreground text-background ring-foreground' : 'bg-white ring-black/[0.05]'}`}>
            <span className="text-xs">{st === 'done' ? 'فاکتور' : STATUS_LABEL[st]}</span>
            <b className="text-lg tabular-nums">{num(state.orders.filter((o) => INVOICE_TYPES.includes(o.type) && o.status === st).length)}</b>
          </button>
        ))}
      </div>
      <SearchBar value={q} onChange={setQ} placeholder="نام مشتری یا شماره فاکتور" />
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={!type} onClick={() => setType('')}>همه</Chip>
        {(Object.keys(TYPE_LABEL) as OrderType[]).map((t) => <Chip key={t} active={type === t} onClick={() => setType(type === t ? '' : t)}>{TYPE_LABEL[t]} {num(state.orders.filter((o) => o.type === t).length)}</Chip>)}
      </div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={!status} onClick={() => setStatus('')}>همه وضعیت‌ها</Chip>
        {STATUS_ORDER.map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(status === s ? '' : s)}>{STATUS_LABEL[s]}</Chip>)}
      </div>
      {list.length === 0 ? <Empty title="فاکتوری پیدا نشد" hint="با «فاکتور جدید» فروش یا خرید ثبت کنید." /> : (
        <div className="space-y-2">
          {list.map((o) => {
            const cn = isStockType(o.type) ? TYPE_LABEL[o.type] : state.customers.find((c) => c.id === o.customerId)?.name ?? 'متفرقه'
            const total = orderTotal(o)
            const paid = paidOnOrder(state, o.id)
            return (
              <Row key={o.id} onClick={() => nav(`/orders/${o.id}`)}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{cn}</p>
                  <p className="text-xs text-muted-foreground">{isStockType(o.type) ? `${orderRef(o)} · ${fdate(o.date)}${o.items.length ? ` · ${o.items.length} قلم` : ''}` : `${TYPE_LABEL[o.type]} · ${orderRef(o)} · ${fdate(o.date)}`}</p>
                </div>
                <div className="text-left">
                  {!isStockType(o.type) && <b className="block text-[13px] tabular-nums">{money(total)}</b>}
                  <div className="mt-0.5 flex items-center justify-end gap-1.5">
                    {isEffective(o.status) && total > 0 && paid >= total && <span className="text-[11px] text-emerald-600">تسویه</span>}
                    <StatusBadge s={o.status} t={o.type} />
                  </div>
                </div>
              </Row>
            )
          })}
        </div>
      )}
      <button onClick={() => setSheet(true)} aria-label="فاکتور جدید" className="fixed bottom-24 left-5 z-30 grid size-14 place-items-center rounded-full bg-foreground text-background shadow-lg shadow-black/20 transition-transform active:scale-90"><Plus className="size-6" /></button>
      <Picker
        open={sheet} onOpenChange={setSheet} title="نوع فاکتور"
        items={INVOICE_TYPES.map((t) => ({ id: t }))}
        match={() => true}
        render={(i) => <span className="font-medium">{TYPE_LABEL[i.id as OrderType]}</span>}
        onPick={(i) => nav(`/orders/new?type=${i.id}`)}
      />
    </Page>
  )
}

const newOrder = (type: OrderType, customerId: string): Order => ({
  id: uid(), number: 0, type, status: 'done', taxRate: 0, customerId, date: Date.now(), items: [], extras: [], deductions: [], discount: 0, note: '', createdAt: Date.now(),
})

export function OrderForm() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const existing = state.orders.find((o) => o.id === id)
  const [o, setO] = useState<Order>(existing ?? { ...newOrder((sp.get('type') as OrderType) || 'sale', sp.get('customer') ?? ''), number: getState().settings.nextNumber })
  const [pickCustomer, setPickCustomer] = useState(false)
  const [pickProduct, setPickProduct] = useState(false)
  const set = <K extends keyof Order>(k: K, v: Order[K]) => setO((x) => ({ ...x, [k]: v }))
  const cur = state.settings.currency
  const t = orderTotals(o)
  const customer = state.customers.find((c) => c.id === o.customerId)
  const defWh = state.warehouses[0]?.id ?? ''
  type P = (typeof state.products)[number]
  const isBuy = o.type === 'purchase' || o.type === 'purchase_return'
  const levelPrice = (p: P, lv: 1 | 2 | 3) => (isBuy ? p.buyPrice : lv === 2 ? p.wholesalePrice || p.sellPrice : lv === 3 ? p.sellPrice3 || p.sellPrice : p.sellPrice)
  const customerLevel = (customer?.priceLevel ?? 1) as 1 | 2 | 3
  const priceFor = (p: P) => levelPrice(p, customerLevel)

  function addProduct(p: (typeof state.products)[number]) {
    setO((x) => {
      const i = x.items.findIndex((it) => it.productId === p.id)
      if (i >= 0) return { ...x, items: x.items.map((it, j) => (j === i ? { ...it, qty: it.qty + 1 } : it)) }
      return { ...x, items: [...x.items, { productId: p.id, name: p.name, qty: x.type === 'audit' ? Math.max(0, stockOf(getState(), p.id)) : 1, price: priceFor(p), discount: !isBuy && !isStockType(x.type) && p.discountPct ? -Math.min(1, p.discountPct / 100) : 0, warehouseId: defWh, level: customerLevel, unit: p.unit }] }
    })
  }
  const upd = (i: number, patch: Partial<Order['items'][number]>) => set('items', o.items.map((it, j) => (j === i ? { ...it, ...patch } : it)))

  async function save(status?: OrderStatus) {
    if (!o.items.length) return toast.error('حداقل یک کالا اضافه کنید')
    const st = status ?? o.status
        if (isEffective(st) && ['sale', 'purchase_return', 'dec', 'waste', 'lend'].includes(o.type)) {
      for (const it of o.items) {
        if (!it.productId) continue
        const prevQty = existing && isEffective(existing.status) ? existing.items.filter((x) => x.productId === it.productId).reduce((a, x) => a + itemQty(x), 0) : 0
        const have = stockOf(state, it.productId) + prevQty
        if (have < itemQty(it)) toast.warning(`موجودی «${it.name}» کافی نیست (${num(have)})`)
      }
    }
    const number = isStockType(o.type) ? 0 : o.number > 0 ? o.number : nextOrderNumber()
    if (!isStockType(o.type)) commitNumber(number)
    let toSave = { ...o, status: st, number, code: existing?.code || o.code || nextOrderCode(), estimated: false }
    if (o.type === 'audit' && !existing) toSave = { ...toSave, items: o.items.map((it) => ({ ...it, qty: it.qty - stockOf(state, it.productId) })) }
    await put('orders', toSave)
    toast.success('فاکتور ثبت شد')
    nav(`/orders/${o.id}`, { replace: true })
  }

  return (
    <Page title={`${existing ? 'ویرایش' : 'ثبت'} فاکتور ${TYPE_LABEL[o.type]}`} back>
      <div className="space-y-4 pb-44">
        {!isStockType(o.type) && (
          <Row onClick={() => setPickCustomer(true)}>
            <span className="text-muted-foreground">{o.type === 'purchase' || o.type === 'purchase_return' ? 'تأمین‌کننده' : 'مشتری'}</span>
            <span className="mr-auto font-medium">{customer?.name ?? 'متفرقه'}</span>
          </Row>
        )}
        {!isStockType(o.type) && <Field label="شماره فاکتور"><NumInput value={o.number} onChange={(v) => set('number', v)} /></Field>}
        <Field label="تاریخ"><JalaliDate value={o.date} onChange={(d) => set('date', d)} /></Field>

        <Group title="کالاها" action={<Button size="sm" variant="secondary" className="h-7 rounded-full text-xs" onClick={() => setPickProduct(true)}><Plus className="size-3.5" />افزودن کالا</Button>}>
          {o.items.length === 0 && <Empty title="کالایی اضافه نشده" action={<Button size="sm" onClick={() => setPickProduct(true)}>افزودن کالا</Button>} />}
          {o.items.map((it, i) => (
            <div key={`${it.productId}-${i}`} className="space-y-2.5 rounded-2xl bg-white p-3 ring-1 ring-black/[0.05]">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate font-medium">{it.name}</p>
                <button aria-label="حذف" onClick={() => set('items', o.items.filter((_, j) => j !== i))} className="grid size-7 place-items-center rounded-full text-muted-foreground active:bg-black/5"><X className="size-4" /></button>
              </div>
              <div className={isStockType(o.type) ? '' : 'grid grid-cols-[auto_1fr] items-center gap-3'}>
                <div className="flex items-center rounded-xl bg-black/[0.045]">
                  <button className="grid size-9 place-items-center" onClick={() => upd(i, { qty: Math.max(0, it.qty - 1) })}><Minus className="size-3.5" /></button>
                  <input dir="ltr" inputMode="decimal" className="w-12 bg-transparent text-center text-[13px] tabular-nums outline-none" value={num(it.qty)} onFocus={(e) => e.currentTarget.select()} onChange={(e) => upd(i, { qty: Number(e.target.value.replace(/[^\d.۰-۹]/g, '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))) || 0 })} />
                  <button className="grid size-9 place-items-center" onClick={() => upd(i, { qty: it.qty + 1 })}><Plus className="size-3.5" /></button>
                </div>
                {!isStockType(o.type) && <NumInput value={it.price} onChange={(v) => upd(i, { price: v })} suffix={cur} />}
                {(() => { const pr = state.products.find((x) => x.id === it.productId); return pr?.unit2 && pr.unit2Coef ? (
                  <div className="col-span-2 mt-2 flex items-center gap-2 text-[11px]">
                    <Chip active={!it.unit2} onClick={() => upd(i, { unit2: false })}>{pr.unit}</Chip>
                    <Chip active={!!it.unit2} onClick={() => upd(i, { unit2: true, coef: pr.unit2Coef })}>{pr.unit2} ({num(pr.unit2Coef)} {pr.unit})</Chip>
                  </div>) : null })()}
                {!isStockType(o.type) && !isBuy && (() => { const pr = state.products.find((x) => x.id === it.productId); return pr ? (
                  <div className="col-span-2 mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">سطح قیمت
                    {([1, 2, 3] as const).map((lv) => <Chip key={lv} active={(it.level ?? 1) === lv} onClick={() => upd(i, { level: lv, price: levelPrice(pr, lv) })}>{num(lv)}</Chip>)}
                  </div>) : null })()}
                {o.type === 'audit' && <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">موجودی شمارش‌شده را وارد کنید؛ تفاوت با موجودی فعلی خودکار ثبت می‌شود.</p>}
              </div>
              {!isStockType(o.type) && <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-2">تخفیف
                  <DiscountInput value={it.discount} onChange={(v) => upd(i, { discount: v })} cur={cur} unit />
                </span>
                <b className="text-[13px] text-foreground tabular-nums">{money(itemTotal(it))}</b>
              </div>}
            </div>
          ))}
        </Group>

        {!isStockType(o.type) && <>
        <AdjustList title="اضافات (مثل هزینه ارسال)" list={o.extras} onChange={(v) => set('extras', v)} cur={cur} />
        <AdjustList title="کسورات" list={o.deductions} onChange={(v) => set('deductions', v)} cur={cur} />
        <Field label="تخفیف کل فاکتور"><DiscountInput value={o.discount} onChange={(v) => set('discount', v)} cur={cur} wide /></Field>
        {!isStockType(o.type) && <Field label="مالیات"><DiscountInput value={-Math.abs(o.taxRate)} onChange={(v) => set('taxRate', Math.abs(v))} cur={cur} percentOnly wide /></Field>}
        </>}
        <Field label="وضعیت">
          <div className="flex flex-wrap gap-2">
            {STATUS_ORDER.map((s) => <Chip key={s} active={o.status === s} onClick={() => set('status', s)}>{statusLabel(o.type, s)}</Chip>)}
          </div>
          {!isEffective(o.status) && <p className="px-1 pt-1 text-[11px] text-muted-foreground">فقط وضعیت «{statusLabel(o.type, 'done')}» روی موجودی و حساب مشتری اثر دارد.</p>}
        </Field>
        <Field label="توضیحات"><Textarea className="min-h-16 rounded-xl" value={o.note} onChange={(e) => set('note', e.target.value)} /></Field>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/[0.05] bg-white/85 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl">
        <div className="mx-auto max-w-2xl">
          {!isStockType(o.type) && <div className="mb-2 flex items-baseline justify-between"><span className="text-xs text-muted-foreground">مبلغ کل</span><b className="text-lg tabular-nums">{money(t.total)} <span className="text-xs font-normal text-muted-foreground">{cur}</span></b></div>}
          <div className="flex gap-2">
            <Button variant="secondary" className="h-11 rounded-2xl" onClick={() => save('draft')}>پیش‌نویس</Button>
            <Button className="h-11 flex-1 rounded-2xl" onClick={() => save()}>ثبت فاکتور</Button>
          </div>
        </div>
      </div>

      <Picker open={pickCustomer} onOpenChange={setPickCustomer} title="انتخاب طرف حساب" items={state.customers.filter((c) => !c.blocked)}
        match={(c, q) => c.name.toLowerCase().includes(q) || c.phone.includes(q)}
        render={(c) => <><span className="font-medium">{c.name}</span><span className="mr-auto text-xs text-muted-foreground">{c.phone}</span></>}
        onPick={(c) => set('customerId', c.id)}
        extra={<Button variant="secondary" className="mb-2 w-full rounded-xl" onClick={() => nav('/customers/new')}>+ مشتری جدید</Button>} />
      <Picker open={pickProduct} onOpenChange={setPickProduct} title="افزودن کالا" items={state.products.filter((p) => !p.archived)}
        match={(p, q) => [p.name, p.sku, p.barcode].some((x) => x.toLowerCase().includes(q))}
        render={(p) => <><div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="text-xs text-muted-foreground">موجودی {num(stockOf(getState(), p.id))} {p.unit}</p></div><b className="text-[13px] tabular-nums">{money(priceFor(p))}</b></>}
        onPick={addProduct}
        extra={<Button variant="secondary" className="mb-2 w-full rounded-xl" onClick={() => nav('/products/new')}>+ کالای جدید</Button>} />
    </Page>
  )
}

function AdjustList({ title, list, onChange, cur }: { title: string; list: Order['extras']; onChange: (l: Order['extras']) => void; cur: string }) {
  return (
    <Group title={title} action={<button className="text-xs text-blue-600" onClick={() => onChange([...list, { title: '', amount: 0 }])}>+ افزودن</button>}>
      {list.map((e, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input className="h-10 flex-1 rounded-xl" placeholder="عنوان" value={e.title} onChange={(ev) => onChange(list.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} />
          <NumInput className="w-36" value={e.amount} onChange={(v) => onChange(list.map((x, j) => (j === i ? { ...x, amount: v } : x)))} suffix={cur} />
          <button onClick={() => onChange(list.filter((_, j) => j !== i))} className="grid size-8 place-items-center text-muted-foreground"><X className="size-4" /></button>
        </div>
      ))}
    </Group>
  )
}

export function OrderDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const o = state.orders.find((x) => x.id === id)
  if (!o) return <Page title="فاکتور" back="/orders"><Empty title="فاکتور پیدا نشد" /></Page>
  const cur = state.settings.currency
  const c = state.customers.find((x) => x.id === o.customerId)
  const t = orderTotals(o)
  const costKnown = o.items.every((i) => state.products.some((p) => p.id === i.productId))
  const cost = o.items.reduce((a, i) => a + itemQty(i) * (state.products.find((p) => p.id === i.productId)?.buyPrice ?? 0), 0)
  const paid = paidOnOrder(state, o.id)
  const rest = t.total - paid
  const payLabel = o.type === 'sale' || o.type === 'purchase_return' ? 'دریافت' : 'پرداخت'

  async function setStatus(s: OrderStatus) { await put('orders', { ...o!, status: s }); toast(`وضعیت: ${statusLabel(o!.type, s)}`) }
  async function del() {
    if (!confirm('این فاکتور و پرداخت‌های متصل به آن حذف شود؟')) return
    for (const p of state.payments.filter((p) => p.orderId === o!.id)) await remove('payments', p.id)
    await remove('orders', o!.id); nav('/orders', { replace: true })
  }
  async function dup() {
    const n = { ...o!, id: uid(), number: nextOrderNumber(), status: 'draft' as OrderStatus, date: Date.now(), createdAt: Date.now() }
    await put('orders', n); toast('نسخه‌ی پیش‌نویس ساخته شد'); nav(`/orders/${n.id}`)
  }
  async function share() {
    const lines = [`${TYPE_LABEL[o!.type]} شماره ${num(o!.number)}`, `${c?.name ?? ''} — ${fdate(o!.date)}`, '',
      ...o!.items.map((i) => `${i.name}  ${num(i.qty)} × ${money(i.price)} = ${money(itemTotal(i))}`), '', `جمع کل: ${money(t.total)} ${cur}`]
    const text = lines.join('\n')
    if (navigator.share) { try { await navigator.share({ text }) } catch { /* لغو */ } }
    else { await navigator.clipboard.writeText(text); toast('متن فاکتور کپی شد') }
  }

  return (
    <Page title={`${TYPE_LABEL[o.type]} ${isStockType(o.type) ? o.code ?? '' : num(o.number)}`} back="/orders" sub={`${fdateLong(o.date)}${o.code && !isStockType(o.type) ? ' · ' + o.code : ''}`}
      actions={<><Button variant="ghost" size="sm" onClick={() => nav(`/orders/${o.id}/edit`)}>ویرایش</Button><Button variant="ghost" size="icon" onClick={del} aria-label="حذف"><Trash2 className="size-4 text-red-500" /></Button></>}>
      <div className="print:text-black">
        {o.estimated && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-6 text-amber-700 print:hidden">تعداد اقلام این فاکتور دقیق است و جمع کل هم درست است، ولی تقسیم قیمت بین ردیف‌ها تخمینی است. با ویرایش فاکتور قیمت هر ردیف را اصلاح کنید؛ پس از اصلاح این پیام برداشته می‌شود.</p>}
        {!isStockType(o.type) && <Row onClick={c ? () => nav(`/customers/${c.id}`) : undefined} className="mb-4">
          <span className="text-muted-foreground">طرف حساب</span><b className="mr-auto">{c?.name ?? 'متفرقه'}</b>
        </Row>}
        <Group title="وضعیت فاکتور">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 print:hidden">
            {STATUS_ORDER.map((s) => <Chip key={s} active={o.status === s} onClick={() => setStatus(s)}>{statusLabel(o.type, s)}</Chip>)}
          </div>
          {!isEffective(o.status) && <p className="px-1 text-[11px] text-muted-foreground">در این وضعیت روی موجودی و مانده مشتری اثری ندارد.</p>}
        </Group>
        <Group title="اقلام">
          {o.items.map((i) => (
            <Row key={i.productId}>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{i.name}</p><p className="text-xs text-muted-foreground tabular-nums">{(() => { const u = i.unit2 ? `${state.products.find((p) => p.id === i.productId)?.unit2 ?? 'واحد فرعی'}` : (i.unit ?? state.products.find((p) => p.id === i.productId)?.unit ?? ''); return isStockType(o.type) ? `${num(i.qty)} ${u}` : `${num(i.qty)} ${u} × ${money(i.price)}${i.discount ? (i.discount < 0 ? ` − ${num(Math.abs(i.discount) * 100)}٪` : ` − ${money(i.discount)}`) : ''}` })()}</p></div>
              {!isStockType(o.type) && <b className="text-[13px] tabular-nums">{money(itemTotal(i))}</b>}
            </Row>
          ))}
        </Group>
        {!isStockType(o.type) && <div className="mb-5 space-y-1.5 rounded-2xl bg-white p-4 ring-1 ring-black/[0.05] text-[13px]">
          <Sum k="جمع اقلام" v={money(t.sub)} />
          {t.tax > 0 && <Sum k="مالیات" v={money(t.tax)} />}
          {o.extras.map((e, i) => <Sum key={`e${i}`} k={`+ ${e.title || 'اضافه'}`} v={money(e.amount)} />)}
          {o.deductions.map((e, i) => <Sum key={`d${i}`} k={`− ${e.title || 'کسر'}`} v={money(e.amount)} />)}
          {t.discount > 0 && <Sum k="تخفیف" v={money(t.discount)} />}
          <div className="my-2 h-px bg-black/[0.06]" />
          <Sum k="مبلغ کل" v={`${money(t.total)} ${cur}`} bold />
          {o.type === 'sale' && costKnown && <Sum k="سود این فاکتور" v={money(t.total - cost)} />}
          {isEffective(o.status) && !isStockType(o.type) && <>
            <Sum k="پرداخت‌شده" v={money(paid)} />
            <Sum k="باقی‌مانده" v={money(Math.max(0, rest))} bold />
          </>}
        </div>}
        {o.note && <p className="mb-5 rounded-2xl bg-black/[0.035] p-3 text-xs">{o.note}</p>}
        <div className="flex flex-wrap gap-2 print:hidden">
          {isEffective(o.status) && !isStockType(o.type) && rest > 0 && c && <Button className="rounded-full" onClick={() => nav(`/payments/new?customer=${c.id}&order=${o.id}&dir=${payLabel === 'دریافت' ? 'receive' : 'pay'}&amount=${rest}`)}>ثبت {payLabel}</Button>}
          <Button variant="secondary" className="rounded-full" onClick={share}>اشتراک‌گذاری</Button>
          <Button variant="secondary" className="rounded-full" onClick={() => nav(`/orders/${o.id}/print`)}>PDF و چاپ</Button>
          <Button variant="secondary" className="rounded-full" onClick={dup}>کپی</Button>
        </div>
      </div>
    </Page>
  )
}
const Sum = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={`flex justify-between ${bold ? 'font-semibold' : 'text-muted-foreground'}`}><span>{k}</span><span className="tabular-nums">{v}</span></div>
)

/** ورودی تخفیف: مبلغ یا درصد (مقدار منفی = درصد، مثل اپ اصلی) */
function DiscountInput({ value, onChange, cur, unit, wide, percentOnly }: { value: number; onChange: (v: number) => void; cur: string; unit?: boolean; wide?: boolean; percentOnly?: boolean }) {
  const [mode, setMode] = useState<'pct' | 'amt'>(percentOnly || value < 0 ? 'pct' : 'amt')
  const pct = percentOnly || mode === 'pct'
  return (
    <div className={`flex items-center gap-1.5 ${wide ? 'w-full' : 'w-40'}`}>
      <NumInput className="flex-1" value={pct ? Math.round(Math.abs(value) * 10000) / 100 : value} onChange={(v) => onChange(pct ? -Math.min(1, v / 100) : v)} suffix={pct ? '٪' : unit ? `${cur}/واحد` : cur} />
      {!percentOnly && (
        <button type="button" onClick={() => { setMode(pct ? 'amt' : 'pct'); onChange(0) }} className="h-10 shrink-0 rounded-xl bg-black/[0.045] px-2.5 text-[11px]" aria-label="تغییر نوع تخفیف">{pct ? 'درصد' : 'مبلغ'}</button>
      )}
    </div>
  )
}

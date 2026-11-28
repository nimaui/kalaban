import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Empty, Field, Group, NumInput, Page, Row, SearchBar } from '@/components/ui-kit'
import { getState, put, remove, stockOf, uid, useDb, type Product } from '@/lib/db'
import { money, num } from '@/lib/format'

export function ProductsPage() {
  const nav = useNavigate()
  const products = useDb((s) => s.products)
  const categories = useDb((s) => s.categories)
  const state = useDb((s) => s)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [onlyLow, setOnlyLow] = useState(false)
  const list = useMemo(
    () => products.filter((p) => !p.archived)
      .filter((p) => !cat || p.categoryId === cat)
      .filter((p) => !q || [p.name, p.sku, p.barcode].some((x) => x.toLowerCase().includes(q.toLowerCase())))
      .filter((p) => !onlyLow || stockOf(state, p.id) <= p.minStock),
    [products, q, cat, onlyLow, state],
  )
  return (
    <Page title="کالاها" sub={`${num(products.filter((p) => !p.archived).length)} کالا`} actions={<Button size="sm" className="rounded-full" onClick={() => nav('/products/new')}><Plus className="size-4" />کالای جدید</Button>}>
      <SearchBar value={q} onChange={setQ} placeholder="نام، کد یا بارکد" />
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={!cat && !onlyLow} onClick={() => { setCat(''); setOnlyLow(false) }}>همه</Chip>
        <Chip active={onlyLow} onClick={() => setOnlyLow(!onlyLow)}>کم‌موجود</Chip>
        {categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.name}</Chip>)}
      </div>
      {list.length === 0 ? (
        <Empty title="کالایی پیدا نشد" hint="اولین کالا را ثبت کنید تا در فاکتورها و انبار استفاده شود." action={<Button size="sm" onClick={() => nav('/products/new')}>ثبت کالا</Button>} />
      ) : (
        <div className="space-y-2">
          {list.map((p) => {
            const st = stockOf(state, p.id)
            return (
              <Row key={p.id} onClick={() => nav(`/products/${p.id}`)}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.sku ? `کد ${p.sku} · ` : ''}{money(p.sellPrice)} {getState().settings.currency}</p>
                </div>
                <Badge variant="secondary" className={st <= p.minStock ? 'bg-red-50 text-red-600' : ''}>{num(st)} {p.unit}</Badge>
              </Row>
            )
          })}
        </div>
      )}
    </Page>
  )
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition-colors ${active ? 'bg-foreground text-background' : 'bg-black/[0.045] text-foreground/70'}`}>{children}</button>
  )
}

const blank = (): Product => ({
  id: uid(), name: '', sku: '', barcode: '', categoryId: '', unit: 'عدد', buyPrice: 0, sellPrice: 0,
  wholesalePrice: 0, minStock: 0, location: '', note: '', archived: false, createdAt: Date.now(),
})

export function ProductForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const existing = state.products.find((p) => p.id === id)
  const [p, setP] = useState<Product>(existing ?? blank())
  const [newCat, setNewCat] = useState('')
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }))
  const cur = state.settings.currency
  const stock = existing ? stockOf(state, p.id) : 0

  async function save() {
    if (!p.name.trim()) return toast.error('نام کالا را وارد کنید')
    await put('products', { ...p, name: p.name.trim() })
    toast.success(existing ? 'کالا ذخیره شد' : 'کالا ثبت شد')
    nav('/products', { replace: true })
  }
  async function addCat() {
    if (!newCat.trim()) return
    const c = { id: uid(), name: newCat.trim() }
    await put('categories', c); set('categoryId', c.id); setNewCat('')
  }
  async function del() {
    const used = state.orders.some((o) => o.items.some((i) => i.productId === p.id))
    if (used) { await put('products', { ...p, archived: true }); toast('کالا در فاکتورها استفاده شده؛ بایگانی شد') }
    else { await remove('products', p.id); toast('کالا حذف شد') }
    nav('/products', { replace: true })
  }

  return (
    <Page title={existing ? 'ویرایش کالا' : 'کالای جدید'} back="/products" actions={existing && <Button variant="ghost" size="icon" onClick={del} aria-label="حذف"><Trash2 className="size-4 text-red-500" /></Button>}>
      <div className="space-y-4 pb-28">
        <Field label="نام کالا"><Input className="h-10 rounded-xl" value={p.name} onChange={(e) => set('name', e.target.value)} autoFocus={!existing} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="کد کالا (SKU)"><Input className="h-10 rounded-xl" dir="ltr" value={p.sku} onChange={(e) => set('sku', e.target.value)} /></Field>
          <Field label="بارکد"><Input className="h-10 rounded-xl" dir="ltr" inputMode="numeric" value={p.barcode} onChange={(e) => set('barcode', e.target.value)} /></Field>
        </div>
        <Field label="دسته‌بندی">
          <div className="flex flex-wrap gap-2">
            {state.categories.map((c) => (
              <button key={c.id} onClick={() => set('categoryId', p.categoryId === c.id ? '' : c.id)} className={`rounded-full px-3.5 py-1.5 text-xs ${p.categoryId === c.id ? 'bg-foreground text-background' : 'bg-black/[0.045]'}`}>{c.name}</button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Input className="h-9 rounded-xl text-xs" placeholder="دسته‌ی جدید" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <Button type="button" variant="secondary" size="sm" onClick={addCat}>افزودن</Button>
          </div>
        </Field>
        <Field label="برند"><Input className="h-10 rounded-xl" value={p.brand ?? ''} onChange={(e) => set('brand', e.target.value)} /></Field>
        <Group title="قیمت‌گذاری و تخفیف">
          <div className="grid grid-cols-2 gap-3">
            <Field label="قیمت خرید"><NumInput value={p.buyPrice} onChange={(v) => set('buyPrice', v)} suffix={cur} /></Field>
            <Field label="قیمت فروش (سطح ۱)"><NumInput value={p.sellPrice} onChange={(v) => set('sellPrice', v)} suffix={cur} /></Field>
            <Field label="قیمت فروش ۲"><NumInput value={p.wholesalePrice} onChange={(v) => set('wholesalePrice', v)} suffix={cur} /></Field>
            <Field label="قیمت فروش ۳"><NumInput value={p.sellPrice3 ?? 0} onChange={(v) => set('sellPrice3', v)} suffix={cur} /></Field>
            <Field label="تخفیف پیش‌فرض (٪)"><NumInput value={p.discountPct ?? 0} onChange={(v) => set('discountPct', Math.min(100, v))} suffix="٪" /></Field>
            <Field label="سود هر واحد"><div className="grid h-10 place-items-center rounded-xl bg-black/[0.035] text-[13px] tabular-nums">{money(p.sellPrice - p.buyPrice)}</div></Field>
          </div>
        </Group>
        <Group title="انبار">
          <div className="grid grid-cols-2 gap-3">
            <Field label="واحد"><Input className="h-10 rounded-xl" value={p.unit} onChange={(e) => set('unit', e.target.value)} /></Field>
            <Field label="حداقل موجودی"><NumInput value={p.minStock} onChange={(v) => set('minStock', v)} /></Field>
            <Field label="واحد فرعی"><Input className="h-10 rounded-xl" value={p.unit2 ?? ''} onChange={(e) => set('unit2', e.target.value)} placeholder="مثلاً جعبه" /></Field>
            <Field label="ضریب واحد فرعی"><NumInput value={p.unit2Coef ?? 0} onChange={(v) => set('unit2Coef', v)} /></Field>
            <Field label="وزن (گرم)"><NumInput value={p.weight ?? 0} onChange={(v) => set('weight', v)} /></Field>
            <Field label="موقعیت در انبار" className="col-span-2"><Input className="h-10 rounded-xl" value={p.location} onChange={(e) => set('location', e.target.value)} placeholder="مثلاً قفسه ۳" /></Field>
          </div>
          {existing && <Row><span className="text-muted-foreground">موجودی فعلی</span><b className="mr-auto tabular-nums">{num(stock)} {p.unit}</b></Row>}
        </Group>
        <Field label="توضیحات"><Textarea className="min-h-20 rounded-xl" value={p.note} onChange={(e) => set('note', e.target.value)} /></Field>
        {existing && <Button variant="secondary" className="w-full rounded-xl" onClick={() => nav(`/products/${p.id}/card`)}>کاردکس کالا</Button>}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/[0.05] bg-white/80 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl">
        <Button className="mx-auto block h-11 w-full max-w-2xl rounded-2xl" onClick={save}>ذخیره</Button>
      </div>
    </Page>
  )
}

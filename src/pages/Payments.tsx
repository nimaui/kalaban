import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Empty, Field, JalaliDate, NumInput, Page, Picker, Row, SearchBar } from '@/components/ui-kit'
import { Chip } from './Products'
import { METHOD_LABEL, put, remove, uid, useDb, type PayMethod, type Payment } from '@/lib/db'
import { fdate, money, num } from '@/lib/format'

export function PaymentsPage() {
  const nav = useNavigate()
  const state = useDb((s) => s)
  const [dir, setDir] = useState<'' | 'receive' | 'pay'>('')
  const [q, setQ] = useState('')
  const list = useMemo(() => state.payments
    .filter((p) => !dir || p.direction === dir)
    .filter((p) => !q || (state.customers.find((c) => c.id === p.customerId)?.name ?? '').includes(q))
    .sort((a, b) => b.date - a.date), [state, dir, q])
  const sumR = state.payments.filter((p) => p.direction === 'receive').reduce((a, p) => a + p.amount, 0)
  const sumP = state.payments.filter((p) => p.direction === 'pay').reduce((a, p) => a + p.amount, 0)
  const cur = state.settings.currency
  return (
    <Page title="دریافت و پرداخت" actions={<Button size="sm" className="rounded-full" onClick={() => nav('/payments/new')}><Plus className="size-4" />تراکنش جدید</Button>}>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]"><p className="text-xs text-muted-foreground">جمع دریافتی</p><p className="mt-1 text-[17px] font-semibold tabular-nums text-emerald-600">{money(sumR)}</p><p className="text-[11px] text-muted-foreground">{cur}</p></div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]"><p className="text-xs text-muted-foreground">جمع پرداختی</p><p className="mt-1 text-[17px] font-semibold tabular-nums text-red-600">{money(sumP)}</p><p className="text-[11px] text-muted-foreground">{cur}</p></div>
      </div>
      <SearchBar value={q} onChange={setQ} placeholder="نام مشتری" />
      <div className="mb-3 flex gap-2">
        <Chip active={!dir} onClick={() => setDir('')}>همه</Chip>
        <Chip active={dir === 'receive'} onClick={() => setDir('receive')}>دریافتی</Chip>
        <Chip active={dir === 'pay'} onClick={() => setDir('pay')}>پرداختی</Chip>
      </div>
      {list.length === 0 ? <Empty title="تراکنشی ثبت نشده" /> : (
        <div className="space-y-2">
          {list.map((p) => (
            <Row key={p.id} onClick={() => nav(`/payments/${p.id}`)}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{state.customers.find((c) => c.id === p.customerId)?.name ?? '—'}</p>
                <p className="text-xs text-muted-foreground">{p.direction === 'receive' ? 'دریافت' : 'پرداخت'} · {METHOD_LABEL[p.method]} · {fdate(p.date)}{p.method === 'cheque' && p.dueDate ? ` · سررسید ${fdate(p.dueDate)}` : ''}</p>
              </div>
              <b className={`text-[13px] tabular-nums ${p.direction === 'receive' ? 'text-emerald-600' : 'text-red-600'}`}>{p.direction === 'receive' ? '+' : '−'}{money(p.amount)}</b>
            </Row>
          ))}
        </div>
      )}
    </Page>
  )
}

export function PaymentForm() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const state = useDb((s) => s)
  const existing = state.payments.find((p) => p.id === id)
  const [p, setP] = useState<Payment>(existing ?? {
    id: uid(), customerId: sp.get('customer') ?? '', orderId: sp.get('order') ?? '',
    direction: (sp.get('dir') as 'receive' | 'pay') || 'receive', method: 'cash',
    amount: Number(sp.get('amount')) || 0, date: Date.now(), dueDate: null, chequeNo: '', note: '',
  })
  const [pick, setPick] = useState(false)
  const set = <K extends keyof Payment>(k: K, v: Payment[K]) => setP((x) => ({ ...x, [k]: v }))
  const c = state.customers.find((x) => x.id === p.customerId)
  const cur = state.settings.currency
  async function save() {
    if (!c) return toast.error('طرف حساب را انتخاب کنید')
    if (p.amount <= 0) return toast.error('مبلغ را وارد کنید')
    await put('payments', { ...p, registeredAt: p.registeredAt ?? Date.now(), dueDate: p.method === 'cheque' ? p.dueDate ?? p.date : null }); toast.success('ثبت شد'); nav(-1)
  }
  async function del() { await remove('payments', p.id); toast('حذف شد'); nav(-1) }
  return (
    <Page title={existing ? 'ویرایش تراکنش' : 'تراکنش جدید'} back actions={existing && <Button variant="ghost" size="icon" onClick={del} aria-label="حذف"><Trash2 className="size-4 text-red-500" /></Button>}>
      <div className="space-y-4 pb-28">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/[0.045] p-1">
          {(['receive', 'pay'] as const).map((d) => (
            <button key={d} onClick={() => set('direction', d)} className={`h-9 rounded-lg text-[13px] transition-colors ${p.direction === d ? 'bg-white font-medium shadow-sm' : 'text-foreground/60'}`}>{d === 'receive' ? 'دریافت' : 'پرداخت'}</button>
          ))}
        </div>
        <Row onClick={() => setPick(true)}><span className="text-muted-foreground">طرف حساب</span><b className="mr-auto">{c?.name ?? 'انتخاب'}</b></Row>
        <Field label="مبلغ"><NumInput value={p.amount} onChange={(v) => set('amount', v)} suffix={cur} /></Field>
        <Field label="روش">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => <Chip key={m} active={p.method === m} onClick={() => set('method', m)}>{METHOD_LABEL[m]}</Chip>)}
          </div>
        </Field>
        <Field label="تاریخ پرداخت (در صورتحساب مشتری می‌آید)"><JalaliDate value={p.date} onChange={(d) => set('date', d)} /></Field>
        <Field label="تاریخ ثبت"><JalaliDate value={p.registeredAt ?? p.date} onChange={(d) => set('registeredAt', d)} /></Field>
        {p.method === 'cheque' && <>
          <Field label="شماره چک"><Input className="h-10 rounded-xl" dir="ltr" value={p.chequeNo} onChange={(e) => set('chequeNo', e.target.value)} /></Field>
          <Field label="سررسید"><JalaliDate value={p.dueDate ?? p.date} onChange={(d) => set('dueDate', d)} /></Field>
        </>}
        <Field label="فاکتور مرتبط">
          <select className="h-10 w-full rounded-xl border border-input bg-white px-3 text-[13px]" value={p.orderId} onChange={(e) => set('orderId', e.target.value)}>
            <option value="">بدون فاکتور (روی حساب)</option>
            {state.orders.filter((o) => o.customerId === p.customerId).map((o) => <option key={o.id} value={o.id}>فاکتور {num(o.number)} — {fdate(o.date)}</option>)}
          </select>
        </Field>
        <Field label="توضیحات"><Textarea className="min-h-16 rounded-xl" value={p.note} onChange={(e) => set('note', e.target.value)} /></Field>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-black/[0.05] bg-white/80 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl">
        <Button className="mx-auto block h-11 w-full max-w-2xl rounded-2xl" onClick={save}>ثبت</Button>
      </div>
      <Picker open={pick} onOpenChange={setPick} title="طرف حساب" items={state.customers} match={(x, q) => x.name.toLowerCase().includes(q)} render={(x) => <span className="font-medium">{x.name}</span>} onPick={(x) => setP((v) => ({ ...v, customerId: x.id, orderId: '' }))} />
    </Page>
  )
}

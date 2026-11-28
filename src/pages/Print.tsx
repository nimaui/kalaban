import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Empty, Page } from '@/components/ui-kit'
import { PaperPage } from '@/components/Paper'
import { Chip } from './Products'
import { INVOICE_TYPES, isEffective, isStockType, itemQty, itemTotal, orderTotals, stockOf, TYPE_LABEL, useDb } from '@/lib/db'
import { invoiceBalances, statement } from '@/lib/accounting'
import { fdate, fromJ, money, num, toJ } from '@/lib/format'
import { numberToWords } from '@/lib/words'

const BAR = 'bg-[#4a4a4a] px-2 py-1 font-semibold text-white'
const CELL = 'border border-[#ddd] px-2 py-1'
const balanceWords = (b: number, name: string, cur: string) =>
  Math.round(b) === 0 ? `۰ ${cur}` : `${money(Math.abs(b))} ${cur} (${b > 0 ? 'طلبکار از' : 'بدهکار به'} ${name})`

/* ───────────────── فاکتور ───────────────── */
export function InvoicePrint() {
  const { id } = useParams()
  const s = useDb((x) => x)
  const o = s.orders.find((x) => x.id === id)
  if (!o) return <Page title="چاپ فاکتور" back><Empty title="فاکتور پیدا نشد" /></Page>
  const st = s.settings
  const cur = st.currency
  const c = s.customers.find((x) => x.id === o.customerId)
  const t = orderTotals(o)
  const isBuy = o.type === 'purchase' || o.type === 'purchase_return'
  const title = `${o.status === 'proforma' ? 'پیش‌فاکتور' : o.status === 'draft' ? 'پیش‌نویس' : o.status === 'canceled' ? 'لغوشده' : 'فاکتور'} ${TYPE_LABEL[o.type]}`
  const shop = { name: st.shopName, phone: st.phone, extra: isBuy ? '' : st.visitor }
  const other = { name: c?.name ?? 'متفرقه', phone: c?.phone ?? '', extra: [[c?.city, c?.province].filter(Boolean).join(' / '), c?.address].filter(Boolean).join(' - ') }
  const seller = isBuy ? other : shop
  const buyer = isBuy ? shop : other
  const totalQty = o.items.reduce((a, i) => a + itemQty(i), 0)
  const gross = o.items.reduce((a, i) => a + itemQty(i) * i.price, 0)
  const lineDisc = gross - t.sub

  const showBalance = !!c && INVOICE_TYPES.includes(o.type)
  const { prev, thisBal } = showBalance ? invoiceBalances(s, o) : { prev: 0, thisBal: 0 }
  const linkedPays = s.payments.filter((p) => p.orderId === o.id).sort((a, b) => a.date - b.date)
  const paidLinked = linkedPays.reduce((a, p) => a + (o.type === 'sale' || o.type === 'purchase_return' ? (p.direction === 'receive' ? p.amount : -p.amount) : (p.direction === 'pay' ? p.amount : -p.amount)), 0)
  const settled = isEffective(o.status) && showBalance && t.total > 0 && paidLinked >= t.total
  const PAYTYPE = { cash: 'نقدی', card: 'کارت', transfer: 'انتقال بانکی', cheque: 'چک' } as const

  const Block = ({ head, who, extraLabel }: { head: string; who: typeof seller; extraLabel: string }) => (
    <div className="mb-1.5">
      <div className={BAR}>{head}</div>
      <div className="grid grid-cols-[1fr_auto]"><div className={`${CELL} grid grid-cols-[3.2rem_1fr]`}><span className="text-[#666]">نام:</span><b>{who.name}</b></div><div className={`${CELL} grid grid-cols-[5.5rem_9rem]`}><span className="text-[#666]">شماره تماس:</span><span>{who.phone ? num(Number(who.phone.replace(/\D/g, ''))).replace(/٬/g, '').padStart(who.phone.length, '۰') : ''}</span></div></div>
      {who.extra && <div className={`${CELL} grid grid-cols-[3.2rem_1fr]`}><span className="text-[#666]">{extraLabel}</span><b>{who.extra}</b></div>}
    </div>
  )

  return (
    <PaperPage title="چاپ فاکتور" fileName={`${TYPE_LABEL[o.type]}-${o.number}`}>
      <div className="mb-3 grid grid-cols-[1fr_2fr_1fr] items-center">
        <div>{st.logo && <img src={st.logo} alt="" className="max-h-16 max-w-[7rem] object-contain" />}</div>
        <div className="text-center">
          <h2 className="text-[20px] font-semibold">{title}</h2>
          <div className="mt-1 flex justify-center gap-6 text-[#444]"><span>شماره فاکتور: <b>{num(o.number)}</b></span><span>تاریخ: <b>{fdate(o.date)}</b></span></div>
        </div>
        <div />
      </div>
      <Block head="اطلاعات فروشنده:" who={seller} extraLabel={isBuy ? 'آدرس:' : 'ویزیتور:'} />
      <Block head="اطلاعات خریدار:" who={buyer} extraLabel={isBuy ? 'ویزیتور:' : 'آدرس:'} />

      <table className="w-full border-collapse text-center">
        <thead><tr className="bg-[#f0f0f0]">
          <th className={`${CELL} w-6`}></th><th className={`${CELL} text-right`}>نام کالا / خدمات</th><th className={CELL}>مقدار</th><th className={CELL}>واحد</th>
          <th className={CELL}>مبلغ واحد ({cur})</th><th className={CELL}>تخفیف هر واحد</th><th className={CELL}>مبلغ کل پس از کسر تخفیف</th>
        </tr></thead>
        <tbody>{o.items.map((it, i) => {
          const p = s.products.find((x) => x.id === it.productId)
          return (<tr key={i}>
            <td className={CELL}>{num(i + 1)}</td><td className={`${CELL} text-right`}>{it.name}</td><td className={CELL}>{num(it.qty)}</td><td className={CELL}>{it.unit2 ? p?.unit2 ?? 'واحد فرعی' : it.unit ?? p?.unit ?? 'عدد'}</td>
            <td className={CELL}>{money(it.price)}</td><td className={CELL}>{it.discount < 0 ? `${num(Math.abs(it.discount) * 100)}٪` : money(it.discount)}</td><td className={CELL}>{money(itemTotal(it))}</td>
          </tr>)
        })}</tbody>
      </table>
      <div className="mb-1.5 flex flex-wrap gap-x-6 gap-y-0.5 border border-t-0 border-[#ddd] bg-[#f6f6f6] px-2 py-1.5">
        <span>جمع اقلام: {num(o.items.length)}</span><span>جمع مقدار: {num(totalQty)}</span>
        <span>جمع کل بدون تخفیف: {money(gross)} {cur}</span><span>جمع تخفیف‌ها: {money(lineDisc)} {cur}</span>
      </div>

      <div className="mb-1.5 grid grid-cols-[1fr_42%] border border-[#ddd]">
        <div className="grid grid-cols-2 text-center" style={{ minHeight: 96 }}>
          <div className="p-1.5"><div className="text-[#555]">امضاء فروشنده</div>{!isBuy && st.signature && <img src={st.signature} alt="" className="mx-auto mt-1 max-h-14 object-contain" />}</div>
          <div className="p-1.5"><div className="text-[#555]">امضاء خریدار</div>{isBuy && st.signature && <img src={st.signature} alt="" className="mx-auto mt-1 max-h-14 object-contain" />}</div>
        </div>
        <div className="border-r border-[#ddd] bg-[#f6f6f6]">
          <Row k="جمع کل:" v={`${money(t.sub)} ${cur}`} bold />
          {t.tax > 0 && <Row k="مالیات:" v={`${money(t.tax)} ${cur}`} />}
          {t.extras > 0 && <Row k="اضافات:" v={`${money(t.extras)} ${cur}`} />}
          {t.deductions > 0 && <Row k="کسورات:" v={`${money(t.deductions)} ${cur}`} />}
          <Row k="تخفیف فاکتور:" v={`${money(t.discount)} ${cur}`} />
          <Row k="قابل پرداخت:" v={`${money(t.total)} ${cur}`} bold />
        </div>
      </div>
      {settled && <div className="mb-1.5" style={{ textAlign: 'left' }}><span className="inline-block rounded-md border-2 border-[#222] px-3 py-1 font-semibold">فاکتور تسویه شده</span></div>}
      <div className={`${CELL} mb-1.5 bg-[#f6f6f6] font-semibold`}>مبلغ به حروف: {numberToWords(t.total)} {cur}</div>

      {showBalance && (
        <div className={`mb-1.5 grid gap-2 ${linkedPays.length ? 'grid-cols-[40%_1fr]' : 'grid-cols-1'}`}>
          {linkedPays.length > 0 && (
            <div>
              <div className="mb-1 text-[#555]">پرداخت‌های این سند:</div>
              <table className="w-full border-collapse text-center">
                <thead><tr className="bg-[#f0f0f0]"><th className={CELL}>تاریخ پرداخت</th><th className={CELL}>نوع</th><th className={CELL}>مبلغ</th></tr></thead>
                <tbody>
                  {linkedPays.map((p) => <tr key={p.id}><td className={CELL}>{fdate(p.date)}</td><td className={CELL}>{p.direction === 'receive' ? 'دریافت' : 'پرداخت'} {PAYTYPE[p.method]}</td><td className={CELL}>{money(p.amount)} {cur}</td></tr>)}
                  <tr className="font-semibold"><td className={CELL} colSpan={2}>جمع:</td><td className={CELL}>{money(linkedPays.reduce((a, p) => a + p.amount, 0))} {cur}</td></tr>
                </tbody>
              </table>
            </div>
          )}
          <div className="border border-[#ddd]" style={{ alignSelf: 'start' }}>
            <BalRow k="مانده قبلی مشتری:" v={balanceWords(prev, c!.name, cur)} shade />
            <BalRow k="مانده این فاکتور:" v={balanceWords(thisBal, c!.name, cur)} />
            <BalRow k="مانده قبلی مشتری با احتساب این فاکتور:" v={balanceWords(prev + thisBal, c!.name, cur)} shade dark />
          </div>
        </div>
      )}
      {!isBuy && (st.cardNo || st.sheba) && (
        <div className={`${CELL} mb-1.5 grid grid-cols-[5.5rem_1fr] gap-y-0.5`}>
          <span>اطلاعات پرداخت:</span>
          <div className="tabular-nums">{st.cardNo && <div>شماره کارت: {st.cardNo}</div>}{st.sheba && <div dir="ltr" className="text-right">شماره شبا: {st.sheba}</div>}</div>
        </div>
      )}
      {o.note && <div className="mb-1.5 text-[#555]">توضیحات: {o.note}</div>}
      <div className="px-1 pt-1 text-[#555]">{st.thanks}</div>
    </PaperPage>
  )
}
const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={`flex justify-between border-b border-[#e4e4e4] px-2 py-1.5 last:border-0 ${bold ? 'font-semibold' : ''}`}><span>{k}</span><span>{v}</span></div>
)
const BalRow = ({ k, v, shade, dark }: { k: string; v: string; shade?: boolean; dark?: boolean }) => (
  <div className={`grid grid-cols-[9.5rem_1fr] px-2 py-1.5 ${dark ? 'bg-[#cfcfcf] font-semibold' : shade ? 'bg-[#ededed]' : ''}`}><span className={dark ? '' : 'text-[#555]'}>{k}</span><span>{v}</span></div>
)

/* ───────────────── صورتحساب مشتری ───────────────── */
type Range = 'all' | '30' | 'month' | 'year'
export function StatementPrint() {
  const { id } = useParams()
  const s = useDb((x) => x)
  const c = s.customers.find((x) => x.id === id)
  const [range, setRange] = useState<Range>('all')
  const cur = s.settings.currency
  const from = useMemo(() => {
    const j = toJ(Date.now())
    if (range === 'all') return 0
    if (range === '30') return Date.now() - 30 * 864e5
    if (range === 'month') return fromJ(j.jy, j.jm, 1)
    return fromJ(j.jy, 1, 1)
  }, [range])
  const st = useMemo(() => (c ? statement(s, c.id, from) : { open: 0, rows: [], end: 0 }), [s, c, from])
  const rows = st.rows
  if (!c) return <Page title="صورتحساب" back><Empty title="مشتری پیدا نشد" /></Page>
  const { open, end } = st
  const labelRange = { all: 'همه', '30': '۳۰ روز گذشته', month: 'ماه جاری', year: 'سال جاری' }[range]

  return (
    <PaperPage title="صورتحساب مشتری" fileName={`صورتحساب-${c.name}`} back={`/customers/${c.id}`}>
      <div className="mb-2 flex gap-2 print:hidden" data-html2canvas-ignore>
        {(['all', '30', 'month', 'year'] as Range[]).map((k) => <Chip key={k} active={range === k} onClick={() => setRange(k)}>{{ all: 'همه', '30': '۳۰ روز', month: 'ماه جاری', year: 'سال جاری' }[k]}</Chip>)}
      </div>
      <div className="relative mb-2 text-center"><h2 className="text-[17px] font-semibold">صورتحساب مشتری</h2><span className="absolute left-0 top-1 text-[#555]">تاریخ گزارش: {fdate(Date.now())}</span></div>
      <div className="mb-2 rounded bg-[#f3f3f3] px-2 py-1.5 text-[#555]">مشتری = {c.name} ; وضعیت سفارش = فاکتور ; بازه = {labelRange}</div>
      <table className="w-full border-collapse text-center">
        <thead><tr className="bg-[#f0f0f0]"><th className={`${CELL} w-7`}></th><th className={`${CELL} text-right`}>شرح</th><th className={CELL}>شماره سفارش</th><th className={CELL}>تاریخ</th><th className={CELL}>بستانکار ({cur})</th><th className={CELL}>بدهکار ({cur})</th><th className={CELL}>توضیحات</th></tr></thead>
        <tbody>
          <tr className="bg-[#f6f6f6]"><td className={CELL}>{num(1)}</td><td className={`${CELL} text-right`}>====== مانده از قبل:</td><td className={CELL}></td><td className={CELL}></td><td className={CELL}>{money(open < 0 ? -open : 0)}</td><td className={CELL}>{money(open > 0 ? open : 0)}</td><td className={CELL}></td></tr>
          {rows.map((r, i) => (
            <tr key={i} className={i % 2 ? 'bg-[#f6f6f6]' : ''}><td className={CELL}>{num(i + 2)}</td><td className={`${CELL} text-right`}>{r.desc.replace(/\d+$/, (n) => num(Number(n)))}</td><td className={CELL}>{r.no}</td><td className={CELL}>{fdate(r.date)}</td><td className={CELL}>{money(r.credit)}</td><td className={CELL}>{money(r.debit)}</td><td className={CELL}>{r.note}</td></tr>
          ))}
          <tr className="bg-[#dcdcdc] font-semibold"><td className={CELL}>{num(rows.length + 2)}</td><td className={`${CELL} text-right`}>====== مانده مشتری:</td><td className={CELL}></td><td className={CELL}></td><td className={CELL}>{money(end < 0 ? -end : 0)}</td><td className={CELL}>{money(end > 0 ? end : 0)}</td><td className={CELL}>{Math.round(end) === 0 ? 'تسویه' : end > 0 ? 'بدهکار' : 'بستانکار'}</td></tr>
        </tbody>
      </table>
      <div className="mt-2 rounded bg-[#f3f3f3] px-2 py-1.5 text-[#777]">تعداد سطرها: {num(rows.length + 2)}</div>
      <div className="mt-2 text-[#555]">[ {s.settings.shopName} ]</div>
    </PaperPage>
  )
}

/* ───────────────── موجودی کالاها ───────────────── */
export function StockPrint() {
  const s = useDb((x) => x)
  const rows = useMemo(() => s.products.filter((p) => !p.archived).map((p) => ({ p, q: stockOf(s, p.id) })).sort((a, b) => b.q - a.q), [s])
  const total = rows.reduce((a, r) => a + r.q, 0)
  return (
    <PaperPage title="موجودی کالاها" fileName="موجودی-کالاها" back="/reports">
      <div className="relative mb-2 text-center"><h2 className="text-[17px] font-semibold">موجودی کالاها</h2><span className="absolute left-0 top-1 text-[#555]">تاریخ گزارش: {fdate(Date.now())}</span></div>
      <div className="mb-2 rounded bg-[#f3f3f3] px-2 py-1.5 text-[#555]">نوع فیلتر = همه کالاها ; ترتیب نمایش = موجودی زیاد به کم</div>
      <table className="w-full border-collapse text-center">
        <thead><tr className="bg-[#f0f0f0]"><th className={`${CELL} w-7`}></th><th className={`${CELL} text-right`}>نام کالا</th><th className={CELL}>شناسه کالا</th><th className={CELL}>موجودی</th><th className={CELL}>واحد</th></tr></thead>
        <tbody>
          {rows.map(({ p, q }, i) => <tr key={p.id} className={i % 2 ? 'bg-[#f6f6f6]' : ''}><td className={CELL}>{num(i + 1)}</td><td className={`${CELL} text-right`}>{p.name}</td><td className={CELL} dir="ltr">{p.sku}</td><td className={`${CELL} font-semibold`}>{num(q)}</td><td className={CELL}>{p.unit}</td></tr>)}
          <tr><td className={CELL}></td><td className={CELL}></td><td className={CELL}></td><td className={`${CELL} font-semibold`}>جمع: {num(total)}</td><td className={CELL}></td></tr>
        </tbody>
      </table>
      <div className="mt-2 rounded bg-[#f3f3f3] px-2 py-1.5 text-[#777]">تعداد سطرها: {num(rows.length)}</div>
      <div className="mt-2 text-[#555]">[ {s.settings.shopName} ]</div>
    </PaperPage>
  )
}
export { isStockType }

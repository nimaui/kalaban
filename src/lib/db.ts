import { openDB, type IDBPDatabase } from 'idb'
import { useSyncExternalStore } from 'react'

/* ───────── انواع ───────── */
export type OrderType = 'sale' | 'purchase' | 'sale_return' | 'purchase_return' | 'inc' | 'dec' | 'audit' | 'waste' | 'lend'
export type OrderStatus = 'draft' | 'proforma' | 'done' | 'canceled'
export type PayMethod = 'cash' | 'card' | 'transfer' | 'cheque'
export type MoveType = 'in' | 'out' | 'adjust' | 'transfer'

export interface Warehouse { id: string; name: string }
export interface Category { id: string; name: string }
export interface Product {
  id: string; name: string; sku: string; barcode: string; categoryId: string
  unit: string; buyPrice: number; sellPrice: number; wholesalePrice: number
  minStock: number; location: string; note: string; archived: boolean; createdAt: number
  brand?: string; sellPrice3?: number; discountPct?: number; weight?: number
  unit2?: string; unit2Coef?: number; locations?: string[]; tagSpecial?: boolean; tagNew?: boolean
}
export interface Customer {
  id: string; name: string; phone: string; city: string; address: string
  note: string; tags: string[]; starred: boolean; blocked: boolean; createdAt: number
  code?: string; priceLevel?: 1 | 2 | 3; province?: string
}
export interface OrderItem { productId: string; name: string; qty: number; price: number; discount: number; warehouseId: string; unit2?: boolean; coef?: number; unit?: string; level?: 1 | 2 | 3 }
export interface Adjustment { title: string; amount: number }
export interface Order {
  id: string; number: number; code?: string; type: OrderType; status: OrderStatus; customerId: string
  date: number; items: OrderItem[]; extras: Adjustment[]; deductions: Adjustment[]
  discount: number; taxRate: number; note: string; createdAt: number
  /** مقدار اقلام دقیق است ولی تقسیم قیمت بین ردیف‌ها تخمینی است (جمع فاکتور دقیق است) */
  estimated?: boolean
}
export interface Payment {
  id: string; customerId: string; orderId: string; direction: 'receive' | 'pay'
  method: PayMethod; amount: number; date: number; dueDate: number | null
  chequeNo: string; note: string; registeredAt?: number
}
export interface Movement {
  id: string; productId: string; warehouseId: string; qty: number
  type: MoveType; date: number; note: string
}
export interface Settings {
  currency: 'تومان' | 'ریال'; shopName: string; nextNumber: number; nextCode?: number
  phone: string; visitor: string; cardNo: string; sheba: string; thanks: string
  logo: string; signature: string; paper: 'A4' | 'A5'; brandSeeded?: boolean; seeded?: boolean
  deviceName?: string; lastFileBackupAt?: number; lastDriveBackupAt?: number
}

export interface State {
  warehouses: Warehouse[]; categories: Category[]; products: Product[]
  customers: Customer[]; orders: Order[]; payments: Payment[]
  movements: Movement[]; settings: Settings
}

const emptyState = (): State => ({
  warehouses: [{ id: 'w1', name: 'انبار اصلی' }],
  categories: [], products: [], customers: [], orders: [], payments: [], movements: [],
  settings: { currency: 'تومان', shopName: 'فروشگاه من', nextNumber: 1001, phone: '', visitor: '', cardNo: '', sheba: '', thanks: 'با تشکر از شما', logo: '', signature: '', paper: 'A4' },
})

export const uid = () => crypto.randomUUID()

/* ───────── ذخیره‌سازی ───────── */
type Coll = Exclude<keyof State, 'settings'>
const COLLS: Coll[] = ['warehouses', 'categories', 'products', 'customers', 'orders', 'payments', 'movements']

let db: IDBPDatabase | null = null
let state: State = emptyState()
let ready = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

async function getDb() {
  if (!db) {
    db = await openDB('kalaban-web', 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          COLLS.forEach((c) => d.createObjectStore(c, { keyPath: 'id' }))
          d.createObjectStore('settings')
        }
        if (oldVersion < 2) d.createObjectStore('snapshots', { keyPath: 'id' }) // نسخه‌ی قبل از آخرین بازیابی
      },
    })
  }
  return db
}

export async function initDb() {
  const d = await getDb()
  const next = emptyState()
  for (const c of COLLS) (next as any)[c] = await d.getAll(c)
  const s = await d.get('settings', 'main')
  if (s) next.settings = { ...next.settings, ...s }
  // فقط در ساخت خصوصی (وقتی فایل seed.json کنار برنامه باشد) اولین اجرا داده‌ی اولیه را می‌خواند؛ نسخه‌ی عمومی seed ندارد.
  if (!next.settings.seeded && (await restoreSeed())) return
  if (!next.settings.seeded) { next.settings = { ...next.settings, seeded: true }; await d.put('settings', next.settings, 'main') }
  state = next
  ready = true
  emit()
}

export const isReady = () => ready

/** داده‌ی اولیه (ساخته‌شده از خروجی‌های اکسل اپ کالابان) را جایگزین همه‌ی اطلاعات می‌کند */
export async function restoreSeed() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}seed.json`, { cache: 'no-store' })
    if (res.headers.get('content-type')?.includes('text/html')) return false // SPA fallback، نه فایل واقعی
    if (!res.ok) return false
    const data = (await res.json()) as State
    data.settings = { ...data.settings, seeded: true }
    await importAll(JSON.stringify(data))
    return true
  } catch { return false }
}

export function useDb<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => sel(state),
  )
}
export const getState = () => state

/* upsert / remove */
export async function put<K extends Coll>(coll: K, item: State[K][number]) {
  const list = state[coll] as any[]
  const i = list.findIndex((x) => x.id === (item as any).id)
  const copy = i >= 0 ? list.map((x, j) => (j === i ? item : x)) : [...list, item]
  state = { ...state, [coll]: copy }
  emit()
  await (await getDb()).put(coll, item)
}
export async function remove(coll: Coll, id: string) {
  state = { ...state, [coll]: (state[coll] as any[]).filter((x) => x.id !== id) }
  emit()
  await (await getDb()).delete(coll, id)
}
export async function saveSettings(patch: Partial<Settings>) {
  state = { ...state, settings: { ...state.settings, ...patch } }
  emit()
  await (await getDb()).put('settings', state.settings, 'main')
}

/* ───────── منطق محاسبه ───────── */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  draft: 'پیش‌نویس', proforma: 'پیش‌فاکتور', done: 'فاکتور', canceled: 'لغو شده',
}
/** نام وضعیت مطابق اپ اصلی: برای فاکتورها «فاکتور» و برای اسناد انبار «تأیید شده» */
export function statusLabel(type: OrderType, st: OrderStatus) {
  if (st === 'done') return isStockType(type) ? 'تأیید شده' : 'فاکتور'
  return STATUS_LABEL[st]
}
export const STATUS_ORDER: OrderStatus[] = ['draft', 'proforma', 'done', 'canceled']
export const TYPE_LABEL: Record<OrderType, string> = {
  sale: 'فروش', purchase: 'خرید', sale_return: 'مرجوعی فروش', purchase_return: 'مرجوعی خرید',
  inc: 'افزایش موجودی', dec: 'کاهش موجودی', audit: 'انبارگردانی', waste: 'ضایعات', lend: 'امانی',
}
export const INVOICE_TYPES: OrderType[] = ['sale', 'purchase', 'sale_return', 'purchase_return']
export const STOCK_TYPES: OrderType[] = ['inc', 'dec', 'audit', 'waste', 'lend']
export const isStockType = (t: OrderType) => STOCK_TYPES.includes(t)
export const METHOD_LABEL: Record<PayMethod, string> = {
  cash: 'نقد', card: 'کارت', transfer: 'انتقال بانکی', cheque: 'چک',
}
/** مطابق اپ اصلی: فقط فاکتور «ثبت‌شده» روی موجودی و حساب مشتری اثر دارد */
export const isEffective = (s: OrderStatus) => s === 'done'

/** تخفیف منفی یعنی درصد (مثلاً ‎-0.1 = ۱۰٪)؛ مثبت یعنی مبلغ برای هر واحد */
/** تعداد مؤثر بر واحد اصلی (اگر با واحد فرعی ثبت شده، ضرب در ضریب) */
export const itemQty = (i: OrderItem) => (i.unit2 ? i.qty * (i.coef || 1) : i.qty)
export const itemTotal = (i: OrderItem) =>
  i.discount < 0 ? itemQty(i) * i.price * (1 - Math.abs(i.discount)) : itemQty(i) * Math.max(i.price - i.discount, 0)
export function orderTotals(o: Pick<Order, 'items' | 'extras' | 'deductions' | 'discount' | 'taxRate'>) {
  const sub = o.items.reduce((a, i) => a + itemTotal(i), 0)
  const tax = sub * Math.abs(o.taxRate || 0)
  const amt = (e: Adjustment) => (e.amount < 0 ? sub * Math.abs(e.amount) : e.amount)
  const extras = o.extras.reduce((a, e) => a + amt(e), 0)
  const ded = o.deductions.reduce((a, e) => a + amt(e), 0)
  const discount = o.discount < 0 ? Math.abs(o.discount) * (sub + tax) : o.discount
  return { sub, tax, extras, deductions: ded, discount, total: Math.round(Math.max(0, sub + tax + extras - ded - discount)) }
}
export const orderTotal = (o: Order) => orderTotals(o).total

/** تأثیر نوع فاکتور روی موجودی */
const stockSign = (t: OrderType) => (['purchase', 'sale_return', 'inc', 'audit'].includes(t) ? 1 : -1)
/** تأثیر روی حساب مشتری: مثبت = مشتری بدهکار است */
const balanceSign = (t: OrderType) => (t === 'sale' || t === 'purchase_return' ? 1 : -1)

export function stockOf(s: State, productId: string, warehouseId?: string) {
  let q = 0
  for (const m of s.movements) {
    if (m.productId === productId && (!warehouseId || m.warehouseId === warehouseId)) q += m.qty
  }
  for (const o of s.orders) {
    if (!isEffective(o.status)) continue
    for (const it of o.items) {
      if (it.productId === productId && (!warehouseId || it.warehouseId === warehouseId)) q += itemQty(it) * stockSign(o.type)
    }
  }
  return q
}

/** مانده مشتری: مثبت = بدهکار (باید بپردازد)، منفی = بستانکار */
export function balanceOf(s: State, customerId: string) {
  let b = 0
  for (const o of s.orders) if (o.customerId === customerId && isEffective(o.status) && INVOICE_TYPES.includes(o.type)) b += orderTotal(o) * balanceSign(o.type)
  for (const p of s.payments) if (p.customerId === customerId) b += p.direction === 'receive' ? -p.amount : p.amount
  return b
}
export const paidOnOrder = (s: State, orderId: string) =>
  s.payments.filter((p) => p.orderId === orderId).reduce((a, p) => a + p.amount, 0)

export function nextOrderNumber() {
  const n = state.settings.nextNumber
  void saveSettings({ nextNumber: n + 1 })
  return n
}
/** اگر کاربر شماره‌ی فاکتور را دستی گذاشت، شمارنده از آن جلوتر برود */
export function commitNumber(n: number) {
  if (n >= state.settings.nextNumber) void saveSettings({ nextNumber: n + 1 })
}
/** کد سفارش به شکل A45 (جدا از شماره‌ی فاکتور) */
export function nextOrderCode() {
  const n = state.settings.nextCode ?? 1
  void saveSettings({ nextCode: n + 1 })
  return `A${n}`
}

/* ───────── پشتیبان‌گیری ───────── */
/** فایل پشتیبان = همه‌ی اطلاعات + یک بخش _meta (برنامه، نسخه، زمان، نام دستگاه) */
export interface BackupMeta { app: 'kalaban-web'; version: 1; createdAt: number; device: string; counts: { products: number; customers: number; orders: number; payments: number } }
export const deviceLabel = () => {
  const ua = navigator.userAgent
  const kind = /iPhone/.test(ua) ? 'آیفون' : /iPad/.test(ua) ? 'آیپد' : /Android/.test(ua) ? 'اندروید' : /Mac/.test(ua) ? 'مک' : /Windows/.test(ua) ? 'ویندوز' : 'دستگاه'
  return state.settings.deviceName?.trim() || kind
}
export function backupMeta(): BackupMeta {
  return { app: 'kalaban-web', version: 1, createdAt: Date.now(), device: deviceLabel(), counts: { products: state.products.length, customers: state.customers.length, orders: state.orders.length, payments: state.payments.length } }
}
export const exportAll = () => JSON.stringify({ ...state, _meta: backupMeta() })

/** بررسی ساختار فایل پشتیبان قبل از جایگزینی اطلاعات */
export function parseBackup(json: string): State & { _meta?: BackupMeta } {
  const data = JSON.parse(json)
  for (const c of COLLS) if (!Array.isArray(data?.[c])) throw new Error('فایل پشتیبان معتبر نیست')
  return data
}

/** نسخه‌ی فعلی را قبل از هر جایگزینی ذخیره می‌کند تا برگشت ممکن باشد */
export async function saveSnapshot(reason: string) {
  await (await getDb()).put('snapshots', { id: 'last', createdAt: Date.now(), reason, json: exportAll() })
}
export async function getSnapshot(): Promise<{ createdAt: number; reason: string } | null> {
  const s = await (await getDb()).get('snapshots', 'last')
  return s ? { createdAt: s.createdAt, reason: s.reason } : null
}
export async function restoreSnapshot() {
  const s = await (await getDb()).get('snapshots', 'last')
  if (!s) return false
  await importAll(s.json)
  return true
}

export async function importAll(json: string) {
  const data = parseBackup(json)
  data.settings = { ...emptyState().settings, ...data.settings, seeded: true } // هرگز دوباره خودکار seed نشود
  delete (data as any)._meta
  const d = await getDb()
  for (const c of COLLS) {
    await d.clear(c)
    for (const it of (data as any)[c] ?? []) await d.put(c, it)
  }
  await d.put('settings', data.settings, 'main')
  await initDb()
}
export async function resetAll() {
  await saveSnapshot('قبل از پاک کردن همه‌ی اطلاعات')
  await importAll(JSON.stringify(emptyState()))
}

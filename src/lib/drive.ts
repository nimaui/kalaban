/**
 * پشتیبان‌گیری در Google Drive، کاملاً از سمت مرورگر (بدون سرور).
 * فقط به «پوشه‌ی مخفی برنامه» (appDataFolder) دسترسی می‌گیرد؛ یعنی برنامه فایل‌های دیگر درایو شما را نمی‌بیند
 * و این فایل‌ها هم در Drive معمولی شما دیده نمی‌شوند.
 */
import { GOOGLE_CLIENT_ID } from './config'

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const SCOPE = `${DRIVE_SCOPE} https://www.googleapis.com/auth/userinfo.email`
const NEED_DRIVE = 'دسترسی به Google Drive داده نشد. در پنجره‌ی گوگل باید گزینه‌ی «See, create, and delete its own configuration data in your Google Drive» را تیک بزنید، بعد Continue.'
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const KEEP = 20 // حداکثر تعداد نسخه‌ها؛ قدیمی‌ترها پاک می‌شوند
const STORE = 'kb.drive'

export interface DriveBackup {
  id: string; name: string; createdAt: number; size: number
  device: string; products: number; customers: number; orders: number; payments: number
}
interface Saved { token: string; exp: number; email: string }

declare global {
  interface Window { google?: { accounts: { oauth2: {
    initTokenClient(c: { client_id: string; scope: string; callback: (r: any) => void; error_callback?: (e: any) => void; prompt?: string }): { requestAccessToken(o?: { prompt?: string; hint?: string }): void }
    revoke(token: string, done?: () => void): void
    hasGrantedAllScopes?(r: unknown, ...scopes: string[]): boolean
  } } } }
}

const load = (): Saved | null => { try { return JSON.parse(localStorage.getItem(STORE) || 'null') } catch { return null } }
const save = (s: Saved | null) => { try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE) } catch { /* حالت خصوصی */ } }

export const driveAvailable = () => !!GOOGLE_CLIENT_ID
export const driveEmail = () => load()?.email ?? ''
export const driveConnected = () => !!load()

let gsi: Promise<void> | null = null
function loadGsi() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  gsi ??= new Promise<void>((res, rej) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true
    s.onload = () => res(); s.onerror = () => { gsi = null; rej(new Error('اتصال به سرویس گوگل برقرار نشد. اینترنت را بررسی کنید.')) }
    document.head.appendChild(s)
  })
  return gsi
}

/** توکن معتبر می‌دهد؛ اگر منقضی بود (فقط با لمس کاربر) پنجره‌ی ورود گوگل را باز می‌کند. */
async function token(interactive: boolean, force = false): Promise<string> {
  const s = load()
  if (!force && s && s.exp - 60_000 > Date.now()) return s.token
  if (!driveAvailable()) throw new Error('شناسه‌ی OAuth گوگل در برنامه تنظیم نشده است.')
  await loadGsi()
  return new Promise<string>((res, rej) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPE,
      callback: async (r) => {
        if (r.error || !r.access_token) return rej(new Error(r.error_description || r.error || 'ورود لغو شد'))
        // کاربر ممکن است در پنجره‌ی گوگل فقط ایمیل را تأیید کرده و تیک Drive را نزده باشد
        const g = window.google!.accounts.oauth2
        if (g.hasGrantedAllScopes && !g.hasGrantedAllScopes(r, DRIVE_SCOPE)) {
          try { g.revoke(r.access_token) } catch { /* ignore */ }
          save(null); return rej(new Error(NEED_DRIVE))
        }
        let email = s?.email ?? ''
        try { const u = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${r.access_token}` } }); email = (await u.json()).email || email } catch { /* ایمیل اختیاری است */ }
        save({ token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000, email })
        res(r.access_token)
      },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'پنجره‌ی ورود بسته شد' : e?.type === 'popup_failed_to_open' ? 'پنجره‌ی ورود باز نشد؛ اجازه‌ی پاپ‌آپ را بدهید' : 'ورود به گوگل ناموفق بود')),
    })
    if (!interactive) return rej(new Error('نیاز به ورود دوباره'))
    client.requestAccessToken({ prompt: s ? '' : 'consent', hint: s?.email || undefined })
  })
}

async function call(path: string, init: RequestInit = {}, base = API, retry = true): Promise<Response> {
  const t = await token(true)
  const res = await fetch(base + path, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${t}` } })
  if (res.status === 401 && retry) { save(load() && { ...load()!, exp: 0 }); await token(true, true); return call(path, init, base, false) }
  if (res.status === 403) {
    const body = await res.clone().text().catch(() => '')
    if (/SCOPE_INSUFFICIENT|insufficientPermissions/.test(body)) { save(null); throw new Error(NEED_DRIVE) }
    throw new Error('سهمیه‌ی Google Drive پر است یا دسترسی مجاز نیست')
  }
  if (!res.ok) throw new Error(`خطای Google Drive (${res.status})`)
  return res
}

export async function connect() { await token(true, true); return driveEmail() }
export function disconnect() {
  const s = load(); save(null)
  try { if (s?.token) window.google?.accounts.oauth2.revoke(s.token) } catch { /* ignore */ }
}

const toBackup = (f: any): DriveBackup => ({
  id: f.id, name: f.name, createdAt: Date.parse(f.createdTime), size: Number(f.size) || 0,
  device: f.appProperties?.device ?? '', products: +f.appProperties?.products || 0, customers: +f.appProperties?.customers || 0,
  orders: +f.appProperties?.orders || 0, payments: +f.appProperties?.payments || 0,
})

export async function listBackups(): Promise<DriveBackup[]> {
  const q = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime desc', pageSize: '100', fields: 'files(id,name,createdTime,size,appProperties)' })
  const res = await call(`/files?${q}`)
  return ((await res.json()).files ?? []).filter((f: any) => /^kalaban-backup-/.test(f.name)).map(toBackup)
}

export async function uploadBackup(json: string, meta: { device: string; counts: { products: number; customers: number; orders: number; payments: number } }) {
  const name = `kalaban-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  const metadata = { name, parents: ['appDataFolder'], mimeType: 'application/json', appProperties: { device: meta.device, ...Object.fromEntries(Object.entries(meta.counts).map(([k, v]) => [k, String(v)])) } }
  const boundary = 'kb' + Math.random().toString(16).slice(2)
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${json}\r\n--${boundary}--`
  const res = await call('?uploadType=multipart&fields=id,name,createdTime,size,appProperties', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body }, UPLOAD)
  const created = toBackup(await res.json())
  // نگه‌داشتن فقط آخرین KEEP نسخه
  try { const all = await listBackups(); for (const old of all.slice(KEEP)) await deleteBackup(old.id) } catch { /* پاکسازی اختیاری است */ }
  return created
}

export async function downloadBackup(id: string): Promise<string> {
  return (await call(`/files/${id}?alt=media`)).text()
}
export async function deleteBackup(id: string) {
  await call(`/files/${id}`, { method: 'DELETE' })
}

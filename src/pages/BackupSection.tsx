import { useCallback, useEffect, useRef, useState } from 'react'
import { Cloud, CloudUpload, HardDriveDownload, RotateCcw, Share2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, Group, Row } from '@/components/ui-kit'
import { backupMeta, deviceLabel, exportAll, getSnapshot, importAll, parseBackup, restoreSeed, restoreSnapshot, resetAll, saveSettings, saveSnapshot, useDb } from '@/lib/db'
import { connect, deleteBackup, disconnect, downloadBackup, driveAvailable, driveConnected, driveEmail, listBackups, uploadBackup, type DriveBackup } from '@/lib/drive'
import { num } from '@/lib/format'

const dt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short' })
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const fileName = () => `kalaban-backup-${new Date().toISOString().slice(0, 10)}.json`

export function BackupSection() {
  const s = useDb((x) => x.settings)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<string>('')
  const [connected, setConnected] = useState(driveConnected())
  const [email, setEmail] = useState(driveEmail())
  const [list, setList] = useState<DriveBackup[] | null>(null)
  const [snap, setSnap] = useState<{ createdAt: number; reason: string } | null>(null)
  const [hasSeed, setHasSeed] = useState(false)

  useEffect(() => { void getSnapshot().then(setSnap) }, [])
  useEffect(() => { void fetch(`${import.meta.env.BASE_URL}seed.json`, { method: 'HEAD' }).then((r) => setHasSeed(r.ok && !r.headers.get('content-type')?.includes('html'))).catch(() => {}) }, [])

  const run = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try { await fn() } catch (e) { toast.error((e as Error).message || 'ناموفق بود', { duration: 7000 }) }
    setConnected(driveConnected()); setEmail(driveEmail()) // اگر دسترسی ناقص بود، حالت «متصل» برداشته شود
    setBusy('')
  }, [])

  /* ───── Google Drive ───── */
  const refresh = () => run('list', async () => { setList(await listBackups()) })
  useEffect(() => { if (connected) void refresh() /* eslint-disable-next-line */ }, [connected])

  const doConnect = () => run('connect', async () => { setEmail(await connect()); setConnected(true); toast.success('به Google Drive وصل شد') })
  const doBackup = () => run('backup', async () => {
    const json = exportAll()
    await uploadBackup(json, backupMeta())
    await saveSettings({ lastDriveBackupAt: Date.now() })
    setConnected(true); setEmail(driveEmail()); setList(await listBackups())
    toast.success('پشتیبان در Google Drive ذخیره شد')
  })
  const doRestore = (b: DriveBackup) => run('restore:' + b.id, async () => {
    const ok = confirm(`اطلاعات این دستگاه با نسخه‌ی ${dt.format(b.createdAt)} (${b.device || 'دستگاه نامشخص'}) جایگزین شود؟\n\n${num(b.orders)} فاکتور، ${num(b.products)} کالا، ${num(b.customers)} مشتری\n\nنسخه‌ی فعلی قبل از جایگزینی ذخیره می‌شود و می‌توانید برگردید.`)
    if (!ok) return
    const json = await downloadBackup(b.id)
    parseBackup(json) // اگر معتبر نبود، قبل از دست‌زدن به اطلاعات خطا می‌دهد
    const keep = s.deviceName
    await saveSnapshot('قبل از بازیابی از Google Drive')
    await importAll(json)
    await saveSettings({ deviceName: keep })
    setSnap(await getSnapshot())
    toast.success('اطلاعات از Google Drive بازیابی شد')
  })
  const doDelete = (b: DriveBackup) => run('del:' + b.id, async () => {
    if (!confirm(`نسخه‌ی ${dt.format(b.createdAt)} از Google Drive حذف شود؟`)) return
    await deleteBackup(b.id); setList(await listBackups()); toast('حذف شد')
  })
  const doDisconnect = () => { disconnect(); setConnected(false); setEmail(''); setList(null); toast('اتصال قطع شد') }

  /* ───── فایل ───── */
  const downloadFile = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([exportAll()], { type: 'application/json' })); a.download = fileName(); a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    void saveSettings({ lastFileBackupAt: Date.now() }); toast.success('پشتیبان ذخیره شد')
  }
  const shareFile = () => run('share', async () => {
    const file = new File([exportAll()], fileName(), { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'پشتیبان کالابان' }); void saveSettings({ lastFileBackupAt: Date.now() }) } catch (e) { if ((e as Error).name !== 'AbortError') throw e } }
    else downloadFile()
  })
  const restoreFile = (f: File) => run('file', async () => {
    const json = await f.text(); parseBackup(json)
    if (!confirm('اطلاعات فعلی با این فایل جایگزین شود؟ نسخه‌ی فعلی قبل از آن ذخیره می‌شود.')) return
    const keep = s.deviceName
    await saveSnapshot('قبل از بازیابی از فایل'); await importAll(json); await saveSettings({ deviceName: keep })
    setSnap(await getSnapshot()); toast.success('اطلاعات بازیابی شد')
  })

  const last = Math.max(s.lastDriveBackupAt ?? 0, s.lastFileBackupAt ?? 0)
  const stale = !last || Date.now() - last > 7 * 864e5

  return (
    <>
      <Group title="پشتیبان‌گیری">
        <p className="px-1 text-xs leading-6 text-muted-foreground">
          اطلاعات فقط روی همین دستگاه ذخیره می‌شود. برای ایمنی و استفاده روی چند دستگاه، پشتیبان بگیرید.
          {last ? ` آخرین پشتیبان: ${dt.format(last)}.` : ' هنوز پشتیبانی نگرفته‌اید.'}
        </p>
        {stale && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">بیش از یک هفته از آخرین پشتیبان گذشته است.</p>}
        <Field label="نام این دستگاه (در لیست نسخه‌های Drive دیده می‌شود)">
          <Input className="h-10 rounded-xl" value={s.deviceName ?? ''} placeholder={deviceLabel()} onChange={(e) => saveSettings({ deviceName: e.target.value })} />
        </Field>
      </Group>

      <Group title="Google Drive">
        {!driveAvailable() ? (
          <p className="px-1 text-xs leading-6 text-muted-foreground">اتصال به Google Drive در این نسخه فعال نشده است (شناسه‌ی OAuth تنظیم نشده).</p>
        ) : !connected ? (
          <>
            <p className="px-1 text-xs leading-6 text-muted-foreground">پشتیبان در پوشه‌ی مخفی برنامه در Drive شما ذخیره می‌شود؛ برنامه به فایل‌های دیگر شما دسترسی ندارد.</p>
            <Button className="w-full rounded-xl" disabled={!!busy} onClick={doConnect}><Cloud className="size-4" />{busy === 'connect' ? 'در حال اتصال…' : 'اتصال به Google Drive'}</Button>
          </>
        ) : (
          <>
            <Row><span className="text-muted-foreground">حساب</span><span dir="ltr" className="mr-auto truncate text-[13px]">{email || 'متصل'}</span></Row>
            <Button className="w-full rounded-xl" disabled={!!busy} onClick={doBackup}><CloudUpload className="size-4" />{busy === 'backup' ? 'در حال ذخیره…' : 'پشتیبان‌گیری در Drive'}</Button>
            <div className="flex items-center justify-between px-1 pt-1"><span className="text-xs text-muted-foreground">نسخه‌های ذخیره‌شده</span><button className="text-xs text-blue-600" onClick={refresh}>{busy === 'list' ? 'در حال بارگذاری…' : 'به‌روزرسانی'}</button></div>
            {list?.length === 0 && <p className="px-1 text-xs text-muted-foreground">هنوز نسخه‌ای در Drive نیست.</p>}
            {list?.map((b) => (
              <div key={b.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-black/[0.05]">
                <div className="flex items-baseline justify-between"><b className="text-[13px]">{dt.format(b.createdAt)}</b><span className="text-[11px] text-muted-foreground">{kb(b.size)}</span></div>
                <p className="text-xs text-muted-foreground">{b.device || 'دستگاه نامشخص'} · {num(b.orders)} فاکتور · {num(b.products)} کالا · {num(b.customers)} مشتری</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" className="flex-1 rounded-xl" disabled={!!busy} onClick={() => doRestore(b)}><RotateCcw className="size-3.5" />بازیابی</Button>
                  <Button size="sm" variant="ghost" className="rounded-xl text-red-600" disabled={!!busy} onClick={() => doDelete(b)} aria-label="حذف نسخه"><Trash2 className="size-3.5" /></Button>
                </div>
              </div>
            ))}
            <Button variant="ghost" className="w-full rounded-xl text-muted-foreground" onClick={doDisconnect}>قطع اتصال از Google Drive</Button>
          </>
        )}
      </Group>

      <Group title="فایل پشتیبان">
        <Button variant="secondary" className="w-full rounded-xl" onClick={downloadFile}><HardDriveDownload className="size-4" />گرفتن پشتیبان</Button>
        <Button variant="secondary" className="w-full rounded-xl" disabled={!!busy} onClick={shareFile}><Share2 className="size-4" />ارسال پشتیبان (Files، AirDrop، …)</Button>
        <Button variant="secondary" className="w-full rounded-xl" onClick={() => fileRef.current?.click()}>بازیابی از پشتیبان</Button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restoreFile(f) }} />
        {snap && (
          <Button variant="secondary" className="w-full rounded-xl" onClick={async () => { if (confirm(`برگردید به اطلاعات قبل از «${snap.reason}» (${dt.format(snap.createdAt)})؟`)) { await restoreSnapshot(); toast.success('برگشت داده شد') } }}>
            <RotateCcw className="size-4" />برگرداندن اطلاعات قبل از آخرین بازیابی
          </Button>
        )}
      </Group>

      <Group title="داده">
        {hasSeed && <Button variant="secondary" className="w-full rounded-xl" onClick={async () => { if (confirm('همه‌ی اطلاعات فعلی پاک و داده‌ی اولیه‌ی خروجی اپ کالابان جایگزین شود؟')) { await saveSnapshot('قبل از بازگردانی داده‌ی اولیه'); toast((await restoreSeed()) ? 'داده‌ی اولیه بازگردانی شد' : 'فایل داده‌ی اولیه پیدا نشد') } }}>بازگردانی داده‌ی اولیه (خروجی اپ کالابان)</Button>}
        <Button variant="ghost" className="w-full rounded-xl text-red-600" onClick={async () => { if (confirm('همه‌ی اطلاعات پاک شود؟ (قبل از آن یک نسخه‌ی برگشت ذخیره می‌شود)')) { await resetAll(); setSnap(await getSnapshot()); toast('پاک شد') } }}>پاک کردن همه‌ی اطلاعات</Button>
      </Group>
    </>
  )
}

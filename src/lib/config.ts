/**
 * شناسه‌ی OAuth گوگل برای پشتیبان‌گیری در Drive (عمومی است و راز نیست؛ فقط برای origin
 * https://nimaui.github.io کار می‌کند). برای نصب شخصی خودتان: README.md ← «ساخت شناسه‌ی Google برای Drive».
 * برای آزمایش می‌توان هنگام build مقدار VITE_GOOGLE_CLIENT_ID را داد.
 */
export const GOOGLE_CLIENT_ID: string =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || '132926376962-36mfd3ceo1dd0dmvntvotk3lr2k61s86.apps.googleusercontent.com'

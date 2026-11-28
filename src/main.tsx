import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// درخواست ذخیره‌ی پایدار: مرورگر داده‌ها را در کمبود حافظه پاک نکند
try { void navigator.storage?.persist?.() } catch { /* ناسازگار */ }

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

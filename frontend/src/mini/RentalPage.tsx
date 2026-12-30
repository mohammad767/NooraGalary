import { FixedPlan } from './FixedPlan'
import { useRef, useState, type FormEvent } from 'react'
import { titles, type MiniId } from './samples'
import './choices.css'

function digits(text: string) {
  return text.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
}
const failed = 'ثبت درخواست تأیید نشد. اتصال را بررسی کنید و دوباره تلاش کنید.'

export default function RentalPage({ initial }: { initial: string }) {
  const [style, setStyle] = useState<MiniId>(
    Object.hasOwn(titles, initial) ? (initial as MiniId) : 'mini-modern',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reference, setReference] = useState('')
  const sending = useRef(false)
  const last = useRef({ data: '', key: '' })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || reference) return
    const form = event.currentTarget
    const values = new FormData(form)
    const read = (key: string) => String(values.get(key) ?? '').trim()
    const contact = digits(read('contact'))
    const invalid = (field: string, msg: string) => {
      setError(msg)
      form.querySelector<HTMLElement>('[name="' + field + '"]')?.focus()
    }
    if (!read('name')) return invalid('name', 'نام خود را وارد کنید.')
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) &&
      !/^(?:09[0-9]{9}|\+[1-9][0-9]{7,14})$/.test(contact.replace(/[ ()-]/g, ''))
    )
      return invalid(
        'contact',
        'ایمیل معتبر یا شمارهٔ همراه با ۰۹ یا پیش‌شمارهٔ بین‌المللی وارد کنید.',
      )
    if (!read('offer')) return invalid('offer', 'یک طرح فعال را انتخاب کنید.')
    const payload = {
      name: read('name'),
      contact,
      offer: JSON.parse(read('offer')),
      proposed_start: read('proposed_start'),
      notes: read('notes'),
    }
    const data = JSON.stringify(payload)
    sending.current = true
    setBusy(true)
    setError('')
    try {
      if (last.current.data !== data) last.current = { data, key: crypto.randomUUID() }
      const signal = AbortSignal.timeout(30000)
      const url = '/api/v1/rental-requests/'
      const tokenResponse = await fetch(url + 'token/', {
        signal,
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
      })
      if (!tokenResponse.ok) throw new Error()
      const { token } = await tokenResponse.json()
      if (!token) throw new Error()
      const response = await fetch(url, {
        signal,
        method: 'POST',
        mode: 'same-origin',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
        body: JSON.stringify({ ...payload, submission: last.current.key }),
      })
      if (response.status === 429)
        return setError('تعداد تلاش‌ها زیاد است. ده دقیقهٔ دیگر دوباره تلاش کنید.')
      if (response.status === 400)
        return setError('اطلاعات یا طرح معتبر نیست. صفحه را تازه و طرح فعال را انتخاب کنید.')
      if (!response.ok) throw new Error()
      const result = await response.json()
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(result.reference)) throw new Error()
      setReference(result.reference)
      last.current = { data: '', key: '' }
    } catch {
      setError(failed)
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  return (
    <div className="site-page rental-page" dir="rtl" lang="fa">
      <div>
        <a href="/#galleries">→ بازگشت به انتخاب گالری</a>
        <main>
          <aside>
            <img alt={titles[style]} src={'/previews/' + style + '.jpg'} width="480" height="320" />
            <h2 dir="ltr">{titles[style]}</h2>
            <strong>۱ اتاق · حداکثر ۵ اثر</strong>
            <p>
              مدت، ظرفیت و هزینه با انتخاب طرح مشخص می‌شوند. مدیر زمان شروع را تأیید می‌کند. ثبت
              درخواست به‌تنهایی نمایشگاه را منتشر نمی‌کند.
            </p>
          </aside>
          {reference ? (
            <section role="status">
              <h1>درخواست شما ثبت شد</h1>
              <p>این کد پیگیری را نگه دارید. مدیر درخواست شما را بررسی می‌کند.</p>
              <output dir="ltr">{reference}</output>
            </section>
          ) : (
            <form onSubmit={submit} onInput={() => setError('')} noValidate>
              <h1>درخواست اجارهٔ گالری</h1>
              <fieldset disabled={busy}>
                <label className="wide">
                  نام و نام خانوادگی
                  <input autoComplete="name" name="name" required maxLength={100} />
                </label>
                <label className="wide">
                  ایمیل یا شمارهٔ همراه
                  <input
                    name="contact"
                    required
                    dir="ltr"
                    maxLength={254}
                    placeholder="name@example.com"
                  />
                </label>
                <label className="wide">
                  سبک گالری
                  <select
                    name="style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value as MiniId)}
                  >
                    {Object.entries(titles).map(([id, title]) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
                <FixedPlan style={style} />
                <label className="wide">
                  تاریخ پیشنهادی شروع (اختیاری، میلادی)
                  <input type="date" name="proposed_start" dir="ltr" />
                </label>
                <label className="wide">
                  توضیحات (اختیاری)
                  <textarea name="notes" rows={3} maxLength={1000} />
                </label>
              </fieldset>
              {error && <p role="alert">{error}</p>}
              <button className="button" type="submit" disabled={busy}>
                {busy ? 'در حال ارسال…' : 'ثبت درخواست'}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}

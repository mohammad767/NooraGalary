import { useState } from 'react'
import { Brand } from './Shell'
import { digits, type Context, type Role, type Run } from './types'

export function OTP({
  run,
  busy,
  change = false,
  lab,
}: {
  run: Run
  busy: boolean
  change?: boolean
  lab: boolean
}) {
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState(false)
  async function issue() {
    if (await run('issue', { email, change })) {
      setSent(true)
      setCode('')
    }
  }
  return (
    <form
      className="n-stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!sent) await issue()
        else if (
          await run('verify', { email, change, code: digits(code) }, change ? 'settings' : 'home')
        ) {
          setSent(false)
          setEmail('')
        }
      }}
    >
      <label>
        {change ? 'ایمیل جدید' : 'نشانی ایمیل'}
        <input
          dir="ltr"
          type="email"
          autoComplete="email"
          required
          readOnly={sent}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {sent && (
        <>
          <small>کد شش‌رقمی ایمیل تا سه دقیقه اعتبار دارد.</small>
          <label>
            کد تأیید
            <input
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              minLength={6}
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        </>
      )}
      <button disabled={busy} className="n-primary">
        {sent ? 'تأیید کد' : 'ارسال کد تأیید'}
      </button>
      {sent && (
        <div className="n-line">
          <button type="button" disabled={busy} onClick={issue}>
            ارسال مجدد پس از یک دقیقه
          </button>
          <button type="button" onClick={() => setSent(false)}>
            ویرایش ایمیل
          </button>
        </div>
      )}
      {lab && (
        <a href="/lab-mail/" target="_blank" rel="noreferrer">
          صندوق ایمیل آزمایشی
        </a>
      )}
    </form>
  )
}
export function Gate({
  role,
  other,
  lab,
  run,
  busy,
}: {
  role: Role
  other: boolean
  lab: boolean
  run: Run
  busy: boolean
}) {
  return (
    <div dir="rtl" className="noora n-login">
      <section className="n-box n-stack">
        <Brand />
        <h2>{role === 'admin' ? 'ورود به مدیریت نورا' : 'ورود یا عضویت هنرمند'}</h2>
        {other ? (
          <>
            <p>برای تغییر نقش، از حساب فعلی خارج شوید.</p>
            <button className="n-primary" onClick={() => void run('logout')}>
              خروج
            </button>
          </>
        ) : role === 'admin' ? (
          <a className="n-primary n-link" href="/admin/login/?next=/dashboard/admin">
            ورود امن مدیر
          </a>
        ) : (
          <OTP run={run} busy={busy} lab={lab} />
        )}
        <a href="/">بازگشت به سایت</a>
      </section>
    </div>
  )
}
export function Settings({ ctx, lab }: { ctx: Context; lab: boolean }) {
  const { s, run, busy } = ctx,
    p = s.me
  return s.role === 'admin' ? (
    <div className="n-stack">
      <div className="n-box n-line">
        <h2>{p.name}</h2>
        <a href="/admin/">مدیریت فنی جنگو</a>
        <a href="/admin/password_change/">تغییر رمز</a>
      </div>
      <div className="n-box n-stack">
        <h2>سابقه عملیات</h2>
        {s.events.map((e, i) => (
          <div className="n-line" key={i}>
            <span>
              {e.label} · شناسه {e.target}
            </span>
            <small>
              کاربر {e.actor} · {new Date(e.at).toLocaleString('fa-IR')}
            </small>
          </div>
        ))}
      </div>
    </div>
  ) : (
    <div className="n-columns">
      <form
        className="n-stack n-box"
        onSubmit={(e) => {
          e.preventDefault()
          const values = Object.fromEntries(new FormData(e.currentTarget))
          if (!(values.file as File).size) delete values.file
          void run('profile', values, 'home')
        }}
      >
        <h2>معرفی هنرمند</h2>
        <small>
          اطلاعات معرفی را جدا از اطلاعات تماس نگه می‌داریم. انتشار پروفایل خودکار نیست.
        </small>
        {p.avatar && <img src={p.avatar} className="n-avatar" alt="عکس پروفایل" />}
        <label>
          تصویر پروفایل
          <input type="file" name="file" accept="image/png,image/jpeg,image/webp" />
        </label>
        <label>
          نام هنری
          <input name="display" defaultValue={p.display} />
        </label>
        <label>
          زندگی‌نامه
          <textarea name="bio" defaultValue={p.bio} />
        </label>
        <label>
          وب‌سایت
          <input name="website" dir="ltr" type="url" defaultValue={p.website} />
        </label>
        <label>
          شبکه‌های اجتماعی
          <input name="socials" defaultValue={p.socials} />
        </label>
        <h3>اطلاعات خصوصی</h3>
        <label>
          نام و نام خانوادگی
          <input name="name" required maxLength={100} defaultValue={p.name} />
        </label>
        <label>
          تلفن
          <input name="phone" type="tel" defaultValue={p.phone} />
        </label>
        <div className="n-fields">
          <label>
            شهر
            <input name="city" defaultValue={p.city} />
          </label>
          <label>
            کشور
            <input name="country" defaultValue={p.country} />
          </label>
        </div>
        <button disabled={busy} className="n-primary">
          ذخیره پروفایل
        </button>
      </form>
      <section className="n-box n-stack">
        <h3>ایمیل تأییدشده</h3>
        <bdi>{p.email}</bdi>
        <OTP run={run} busy={busy} change lab={lab} />
        <button className="n-danger" onClick={() => void run('logout-all')}>
          خروج از تمام دستگاه‌ها
        </button>
      </section>
    </div>
  )
}

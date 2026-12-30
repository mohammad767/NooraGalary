import { FixedPlan } from '../mini/FixedPlan'
import { useState } from 'react'
import { date, fa, localInput, type Context, type Gallery, type State } from './types'
import { Empty, Requests, Tag } from './Dashboard'
import { styleName, planMatches } from './types'
export const accept = 'image/jpeg,image/png,image/webp'
const choices = ['mini-modern', 'mini-luxury', 'mini-industrial']
export function RequestPage({ ctx, name, id }: { ctx: Context; name: string; id: number }) {
  const { s, run, go, busy } = ctx,
    admin = s.role === 'admin'
  const [query, search] = useState(''),
    [status, filter] = useState(''),
    [style, select] = useState(choices[2])
  const [submission] = useState(() => crypto.randomUUID())
  const [owner, setOwner] = useState(0)
  const r = s.requests.find((x) => x.id === id)
  if (name === 'request' && !admin)
    return (
      <div className="n-columns">
        <form
          className="n-box n-stack"
          onSubmit={(e) => {
            e.preventDefault()
            const d = Object.fromEntries(new FormData(e.currentTarget))
            void run(
              'request',
              {
                ...d,
                submission,
                offer: JSON.parse(String(d.offer)),
              },
              'requests',
            )
          }}
        >
          <label>
            سبک گالری
            <select value={style} onChange={(e) => select(e.target.value)}>
              {choices.map((x) => (
                <option key={x} value={x}>
                  {styleName(x)}
                </option>
              ))}
            </select>
          </label>
          <FixedPlan style={style} />
          <label>
            تاریخ پیشنهادی (میلادی)
            <input type="date" name="proposed_start" />
          </label>
          <label>
            توضیحات
            <textarea name="notes" maxLength={1000} />
          </label>
          <small>درخواست با نام {s.me.name} و ایمیل تأییدشده شما ثبت می‌شود.</small>
          <button className="n-primary" disabled={busy}>
            ثبت درخواست
          </button>
        </form>
        <div className="n-tile">
          <img src={'/previews/' + style + '.jpg'} alt={styleName(style)} />
        </div>
      </div>
    )
  if (name === 'applicant')
    return r ? (
      <section className="n-box n-stack">
        <div className="n-line">
          <h2>{r.name}</h2>
          <Tag value={r.status} />
        </div>
        <bdi>{r.contact}</bdi>
        <p>
          {styleName(r.style)} · {fa(r.artwork_count)} اثر · {fa(r.duration_days)} روز{' '}
          {r.price != null && ' · ' + fa(r.price) + ' تومان'}
        </p>
        <p>
          شروع پیشنهادی {date(r.proposed_start)} · ثبت {date(r.created, true)}
        </p>
        <p>
          کد پیگیری <bdi>{r.reference}</bdi>
        </p>
        <p>{r.notes}</p>
        {admin && !r.show && !r.artist && (
          <details>
            <summary>اتصال درخواست قدیمی پس از احراز مالکیت</summary>
            <form
              className="n-stack"
              onSubmit={(e) => {
                e.preventDefault()
                void run('bind-request', {
                  id: r.id,
                  owner,
                  confirmed: !!new FormData(e.currentTarget).get('confirmed'),
                })
              }}
            >
              <small>
                مدرک ارتباط متقاضی با این سفارش را جداگانه بررسی کنید. تشابه نام یا شماره کافی نیست.
              </small>
              <Owner ctx={ctx} value={owner} set={setOwner} hideInvitation />
              <button disabled={busy || !owner} className="n-outline">
                ثبت مالک تأییدشده
              </button>
            </form>
          </details>
        )}
        {admin && !r.show ? (
          <form
            className="n-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const el = e.nativeEvent as SubmitEvent
              void run('review', {
                id: r.id,
                previous: r.status,
                status: (el.submitter as HTMLButtonElement).value,
                feedback: new FormData(e.currentTarget).get('feedback'),
              })
            }}
          >
            <label>
              توضیح برای هنرمند
              <textarea name="feedback" defaultValue={r.feedback} />
            </label>
            <div className="n-actions">
              {r.status !== 'approved' && (
                <button className="n-primary" value="approved" disabled={busy}>
                  تأیید درخواست
                </button>
              )}
              {r.status !== 'rejected' && (
                <button className="n-danger" value="rejected" disabled={busy}>
                  رد درخواست
                </button>
              )}
              {r.status === 'approved' && (
                <button type="button" className="n-primary" onClick={() => go('new/' + r.id)}>
                  ساخت نمایشگاه اختصاصی
                </button>
              )}
            </div>
          </form>
        ) : (
          <p>{r.feedback}</p>
        )}
        {r.show && (
          <button className="n-outline" onClick={() => go('edit/' + r.show)}>
            نمایشگاه اختصاصی
          </button>
        )}
      </section>
    ) : (
      <Empty />
    )
  const list = s.requests.filter(
    (x) =>
      (!status || status === x.status) &&
      (x.name + x.contact + x.reference + styleName(x.style))
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return (
    <div className="n-stack">
      <div className="n-fields">
        <input
          aria-label="جست‌وجو"
          placeholder="نام، سبک یا کد پیگیری"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="وضعیت درخواست" onChange={(e) => filter(e.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          <option value="pending">در انتظار بررسی</option>
          <option value="approved">تأیید شده</option>
          <option value="rejected">رد شده</option>
        </select>
      </div>
      <Requests ctx={ctx} list={list} />
      {admin &&
        list
          .filter((x) => !x.show && x.status === 'approved')
          .map((x) => (
            <button key={x.id} onClick={() => go('applicant/' + x.id)}>
              بررسی مشخصات {x.name}
            </button>
          ))}
    </div>
  )
}

export function Basic({ copy, saved }: { copy?: Gallery; saved?: State['steps'][string] }) {
  return (
    <>
      <label>
        عنوان
        <input
          name="title"
          required
          defaultValue={copy ? copy.title + ' • نسخه تازه' : saved?.title}
          maxLength={255}
        />
      </label>
      <small>نشانی اختصاصی و یکتا هنگام ساخت به‌صورت خودکار ایجاد می‌شود.</small>
      <label>
        توضیحات
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={copy?.description ?? saved?.description}
        />
      </label>
    </>
  )
}
export function Create({ ctx, copy }: { ctx: Context; copy?: Gallery }) {
  return (
    <form
      className="n-box n-stack"
      onSubmit={(e) => {
        e.preventDefault()
        const d = Object.fromEntries(new FormData(e.currentTarget))
        if (!(d.file as File).size) delete d.file
        void ctx.run('create', { ...d, copy: copy?.id }, 'edit/$id')
      }}
    >
      {copy && (
        <p className="n-note">
          معماری و جایگاه‌ها با شناسه‌های مستقل کپی می‌شوند. آثار، فایل‌ها و قرارداد مشتری نزد خودش
          می‌ماند.
        </p>
      )}
      <Basic copy={copy} />
      <label>
        سبک معماری
        <select name="style">
          <option value="custom">مدرن</option>
          <option value="classic">کلاسیک</option>
          <option value="industrial">صنعتی</option>
        </select>
      </label>
      <label>
        تصویر کاور
        <input type="file" name="file" accept={accept} />
      </label>
      <label>
        <input type="checkbox" name="template" />
        قالب خصوصی قابل اجاره
      </label>
      <button className="n-primary" disabled={ctx.busy}>
        ساخت پیش‌نویس
      </button>
    </form>
  )
}

export function Owner({
  ctx,
  value,
  set,
  locked = false,
  saved,
  hideInvitation,
}: {
  ctx: Context
  value: number
  set: (v: number) => void
  locked?: boolean
  saved?: State['steps'][string]
  hideInvitation?: boolean
}) {
  return (
    <>
      <label>
        حساب تأییدشده هنرمند
        <select name="owner" disabled={locked} value={value} onChange={(e) => set(+e.target.value)}>
          <option value={0}>بدون حساب</option>
          {ctx.s.artists
            .filter((a) => a.active || a.id === value)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.email}
              </option>
            ))}
        </select>
      </label>
      {value ? (
        <label>
          <input
            type="checkbox"
            key={value}
            name="confirmed"
            defaultChecked={saved?.owner === value && saved.confirmed}
            required
          />
          هویت مالک و ارتباط او با سفارش را تأیید می‌کنم
        </label>
      ) : hideInvitation ? null : (
        <label>
          دعوت پس از ورود با این ایمیل (بدون ارسال پیام)
          <input type="email" name="invite" defaultValue={saved?.invite} />
        </label>
      )}
    </>
  )
}

export function Wizard({ ctx, id }: { ctx: Context; id: number }) {
  const { s, go, run, busy } = ctx
  const r = s.requests.find((x) => x.id === id && x.status === 'approved' && !x.show)
  const fixedTemplate = r?.plan ? s.plans.find((p) => p.id === r.plan)?.template : undefined
  const templates = s.galleries.filter(
    (g) =>
      g.role === 'template' &&
      g.orderable &&
      (!r || g.style === r.style) &&
      (!fixedTemplate || g.template === fixedTemplate),
  )
  const saved = s.steps[String(r?.id || 0)]
  const [currentStep, jump] = useState(saved?.step || 0),
    [owner, setOwner] = useState(r?.artist || saved?.owner || 0),
    [customer, choose] = useState(saved?.customer || 0)
  const [tid, pick] = useState(fixedTemplate || saved?.tid || templates[0]?.template),
    [pid, select] = useState(saved?.pid || 0)
  const [start, time] = useState(() => saved?.start || localInput(new Date().toISOString()))
  const steps = ['هنرمند', 'گالری', 'مشخصات', 'قرارداد', 'آثار', 'بازبینی']
  const g = templates.find((g) => g.template === tid)
  const matching = s.plans.filter((p) => p.template === tid && planMatches(p, r))
  const plans = matching.filter((p) => p.active)
  const plan = plans.find((p) => p.id === pid) || plans[0]
  const step = currentStep === 4 && !plan ? 3 : currentStep
  const createPlan = step === 3 && !!g && !plan && !r?.plan
  if (id && !r) return <Empty />
  const end =
    start && plan ? new Date(new Date(start).valueOf() + plan.days * 86400000).toISOString() : ''
  return (
    <form
      className="n-stack n-box"
      onSubmit={async (e) => {
        e.preventDefault()
        const d = Object.fromEntries(new FormData(e.currentTarget))
        if (createPlan && g) {
          const days = r?.duration_days ?? Number(d.planDays)
          const capacity = Number(d.planCapacity)
          const price = Number(d.planPrice)
          if (
            confirm(
              `طرح فعال برای ${g.title} با مدت ${fa(days)} روز، ظرفیت ${fa(capacity)} اثر و مبلغ ${fa(price)} تومان برای این سفارش و سفارش‌های بعدی ثبت شود؟`,
            )
          ) {
            jump(3)
            await run('plan', { template: g.template, days, capacity, price, active: true })
          }
          return
        }
        const files = [
          ['poster', d.poster],
          ['cover', d.cover],
        ] as const
        delete d.poster
        delete d.cover
        const data = {
          ...d,
          request: r?.id,
          customer,
          owner,
          confirmed: !!d.confirmed,
          tid,
          pid: plan?.id,
          start,
        }
        if (step < 4) {
          const payload = { ...data, step: step + 1 }
          let savedFile = false
          if (step === 2)
            for (const [kind, file] of files)
              if (file instanceof File && file.size) {
                if (!(await run('step', { ...payload, kind, file }))) return
                savedFile = true
              }
          if (savedFile || (await run('step', payload))) jump(step + 1)
          return
        }
        if (
          plan &&
          g &&
          confirm(
            'پیش‌نویس با این شرایط ساخته شود؟ ثبت قطعی قرارداد هنگام انتشار یا زمان‌بندی است.',
          )
        )
          void run(
            'show',
            {
              ...data,
              delegated: d.mode === 'artist',
              plan: plan.id,
              price: plan.price,
              capacity: plan.capacity,
              days: plan.days,
              rooms: g.rooms,
              start: new Date(start).toISOString(),
            },
            'edit/$id',
          )
      }}
    >
      <div className="n-actions">
        {steps.map((x, i) => (
          <span className={'n-tag ' + (step === i ? 'active' : '')} key={x}>
            {fa(i + 1)} · {x}
          </span>
        ))}
      </div>
      <section hidden={step !== 0}>
        <div className="n-stack">
          <label>
            درخواست تأییدشده
            <select
              value={r?.id || 0}
              onChange={(e) => go(+e.target.value ? 'new/' + e.target.value : 'new')}
            >
              <option value={0}>سفارش مستقیم</option>
              {s.requests
                .filter((x) => x.status === 'approved' && !x.show)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {styleName(x.style)} · {fa(x.duration_days)} روز
                  </option>
                ))}
            </select>
          </label>
          <label>
            مشتری
            <select value={customer} onChange={(e) => choose(+e.target.value)}>
              <option value={0}>مشتری جدید</option>
              {s.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.contact}
                </option>
              ))}
            </select>
          </label>
          {!customer && (
            <div className="n-fields">
              <label>
                نام مشتری
                <input name="name" required defaultValue={saved?.name ?? r?.name} />
              </label>
              <label>
                راه تماس
                <input name="contact" required defaultValue={saved?.contact ?? r?.contact} />
              </label>
            </div>
          )}
          <Owner ctx={ctx} saved={saved} value={owner} set={setOwner} locked={!!r?.artist} />
        </div>
      </section>
      <section hidden={step !== 1}>
        <div className="n-cards">
          {templates.map((t) => (
            <article key={t.id} className="n-tile">
              <img src={t.cover} alt="" />
              <div className="n-line">
                <button
                  type="button"
                  className={t.id === g?.id ? 'n-primary' : 'n-outline'}
                  onClick={() => {
                    pick(t.template)
                    select(0)
                  }}
                >
                  {t.title}
                </button>
                <small>
                  {fa(t.rooms)} اتاق · {fa(t.capacity)} جایگاه
                </small>
              </div>
            </article>
          ))}
        </div>
        {!g && (
          <p>
            {fixedTemplate
              ? 'قالب طرح انتخابی غیرفعال است. برای ادامه، آن را در گالری‌ها فعال کنید.'
              : 'ابتدا یک قالب قابل سفارش را از گالری‌ها فعال کنید.'}
          </p>
        )}
      </section>
      <fieldset hidden={step !== 2} disabled={step < 2}>
        <div className="n-stack">
          <Basic saved={saved} />
          <label>
            برگزارکننده
            <input
              name="organizer"
              required={step >= 2}
              defaultValue={saved?.organizer ?? r?.name}
            />
          </label>
          <label>
            پوستر
            <input type="file" name="poster" accept={accept} />
          </label>
          <label>
            کاور
            <input type="file" name="cover" accept={accept} />
          </label>
          <small>تصویرهای ذخیره‌شده را در کارگاه می‌توانید عوض کنید.</small>
        </div>
      </fieldset>
      <section hidden={step !== 3}>
        <div className="n-stack">
          {r && (
            <p>
              درخواست {styleName(r.style)} · {fa(r.duration_days)} روز · {fa(r.artwork_count)} اثر
            </p>
          )}
          {plan && (
            <label>
              طرح اجاره
              <select
                aria-label="طرح اجاره"
                value={plan.id}
                onChange={(e) => select(+e.target.value)}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fa(p.days)} روز · تا {fa(p.capacity)} اثر · {fa(p.price)} تومان
                  </option>
                ))}
              </select>
            </label>
          )}
          {!g && (
            <p className="n-note">
              قالب در دسترس نیست. به مرحلهٔ گالری برگردید و قالب قابل سفارش را انتخاب کنید.
            </p>
          )}
          {r?.plan && !plan && (
            <p className="n-note">
              طرح انتخابی تغییر کرده یا غیرفعال است. برای حفظ شرایط درخواست، طرح قبلی را در{' '}
              <a href="#plans">مدیریت طرح‌ها</a> بررسی کنید.
            </p>
          )}
          {createPlan && g && (
            <>
              <p className="n-note" role="status">
                {matching.length
                  ? 'طرح سازگار غیرفعال است. برای فعال‌کردن آن به مدیریت طرح‌ها بروید یا طرح جدیدی بسازید.'
                  : r
                    ? `برای ${g.title} طرح فعال ${fa(r.duration_days)} روزه با ظرفیت حداقل ${fa(r.artwork_count)} اثر وجود ندارد.`
                    : `برای ${g.title} طرح فعالی وجود ندارد.`}{' '}
                <a href="#plans">مدیریت طرح‌ها</a>
              </p>
              <h3>طرح جدید برای {g.title}</h3>
              <div className="n-fields">
                <label>
                  مدت به روز
                  <input
                    type="number"
                    name="planDays"
                    required
                    min={1}
                    max={3650}
                    readOnly={!!r}
                    defaultValue={r?.duration_days ?? 30}
                  />
                </label>
                <label>
                  ظرفیت آثار
                  <input
                    type="number"
                    name="planCapacity"
                    required
                    min={r?.artwork_count ?? 1}
                    max={g.capacity}
                    defaultValue={g.capacity}
                  />
                </label>
                <label>
                  مبلغ به تومان
                  <input
                    type="number"
                    name="planPrice"
                    required
                    min={0}
                    max={Number.MAX_SAFE_INTEGER}
                  />
                </label>
              </div>
              <small>
                این طرح پس از تأیید برای سفارش‌های بعدی هم فعال می‌شود. ثبت طرح به‌تنهایی قرارداد
                ایجاد نمی‌کند.
              </small>
            </>
          )}
          {plan && (
            <label>
              شروع به وقت دستگاه (میلادی)
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => time(e.target.value)}
                required={step === 3}
              />
            </label>
          )}
        </div>
      </section>
      {step >= 3 && plan && (
        <p className="n-note">
          {g?.title} · {fa(g?.rooms || 0)} اتاق · {fa(plan.capacity)} اثر · {fa(plan.days)} روز ·{' '}
          {fa(plan.price)} تومان
          <br />
          از {date(start, true)} تا {date(end, true)} به وقت تهران
        </p>
      )}
      <section hidden={step !== 4}>
        <label>
          مسئول بارگذاری آثار
          <select key={owner} name="mode" defaultValue={owner ? 'artist' : 'admin'}>
            <option value="artist">هنرمند</option>
            <option value="admin">مدیر</option>
          </select>
        </label>
        <p>
          پس از ساخت، پیش‌نویس خالی در کارگاه باز می‌شود. بازبینی و انتشار از همان‌جا انجام می‌شود.
        </p>
      </section>
      <div className="n-actions">
        {step > 0 && (
          <button type="button" className="n-outline" onClick={() => jump(step - 1)}>
            قبلی
          </button>
        )}
        <button
          disabled={busy || (step >= 1 && !g) || (step >= 3 && !plan && !createPlan)}
          className="n-primary"
        >
          {createPlan
            ? 'ثبت و انتخاب طرح'
            : step === 4
              ? 'ساخت پیش‌نویس و ورود به کارگاه'
              : 'ادامه'}
        </button>
        {saved && (
          <button
            type="button"
            onClick={async () => {
              if (
                confirm('فرم نیمه‌کاره پاک شود؟') &&
                (await run('step', { request: r?.id, reset: true }))
              )
                location.reload()
            }}
          >
            شروع دوباره
          </button>
        )}
      </div>
    </form>
  )
}

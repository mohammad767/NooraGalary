import { useEffect, useState } from 'react'
import { errorText, get, post } from './api'
import { fa, localInput, planMatches, type Context, type Gallery } from './types'
import { Tag } from './Dashboard'
import { asset, type Doc } from './design'
import { Rooms } from './Floor'
import { Hang, Works } from './Hang'
import { Links } from './Lists'
import { accept, Owner } from './Orders'
import './editor.css'

type Snapshot = { revision: number; doc: Doc }
type Props = { ctx: Context; gallery: Gallery; initial: string }
function AdminTools({
  ctx,
  g,
  op,
}: {
  ctx: Context
  g: Gallery
  op: (action: string, extra?: Record<string, unknown>) => void
}) {
  const [owner, set] = useState(g.owner || 0)
  const fixed = g.quote.start ? ctx.s.requests.find((r) => r.show === g.id && r.plan) : undefined
  const plans = ctx.s.plans.filter(
    (p) => p.active && p.template === g.template && planMatches(p, fixed),
  )
  const start =
    g.quote.start ||
    (g.ends ? new Date(Math.ceil(Date.parse(g.ends) / 60000) * 60000).toISOString() : '')
  return (
    <div className="n-stack">
      {g.show && (
        <>
          <form
            className="n-box n-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const d = Object.fromEntries(new FormData(e.currentTarget))
              op('assign', { ...d, owner, delegated: !!d.delegated, confirmed: !!d.confirmed })
            }}
          >
            <h3>واگذاری نمایشگاه</h3>
            {g.invite && <p>دعوت در انتظار {g.invite}</p>}
            <Owner value={owner} set={set} ctx={ctx} locked={!!g.owner} />
            <label>
              <input type="checkbox" name="delegated" defaultChecked={g.delegated} />
              اجازه بارگذاری هنرمند
            </label>
            <button className="n-outline">ثبت دسترسی</button>
          </form>
          <form
            className="n-box n-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const d = Object.fromEntries(new FormData(e.currentTarget))
              const plan = plans.find((p) => p.id === Number(d.plan))
              if (
                plan &&
                confirm(
                  g.quote.start ? 'توافق اولیه تغییر کند؟' : 'دوره جدید بدون امکان تغییر ثبت شود؟',
                )
              )
                op('renew', {
                  ...plan,
                  plan: plan.id,
                  start: new Date(String(d.start)).toISOString(),
                })
            }}
          >
            <h3>{g.quote.start ? 'اصلاح توافق پیش از ثبت قرارداد' : 'دوره جدید اجاره'}</h3>
            <label>
              طرح
              <select name="plan" required defaultValue={g.plan ?? ''}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fa(p.days)} روز · {fa(p.capacity)} اثر · {fa(p.price)} تومان
                  </option>
                ))}
              </select>
            </label>
            <label>
              شروع به وقت دستگاه
              <input required name="start" type="datetime-local" defaultValue={localInput(start)} />
            </label>
            {!plans.length && (
              <p className="n-note">
                {fixed
                  ? 'شرایط طرح انتخابی هنرمند تغییر کرده یا طرح غیرفعال است.'
                  : 'برای این قالب طرح فعالی وجود ندارد.'}{' '}
                <a href="#plans">بررسی طرح‌ها و تعرفه‌ها</a>
              </p>
            )}
            <button className="n-outline" disabled={!plans.length}>
              ثبت دوره
            </button>
          </form>
        </>
      )}
      <div className="n-actions n-box">
        {g.show && (
          <button
            className="n-outline"
            onClick={() => op('suspend', { value: g.state !== 'suspended' })}
          >
            {g.state === 'suspended' ? 'رفع تعلیق' : 'تعلیق نمایشگاه'}
          </button>
        )}
        {g.listed && (
          <button className="n-outline" onClick={() => op('unpublish')}>
            توقف انتشار
          </button>
        )}
        <button
          className="n-outline"
          onClick={() => {
            if (confirm('وضعیت بایگانی تغییر کند؟')) op(g.archived ? 'restore' : 'archive')
          }}
        >
          {g.archived ? 'بازگردانی' : 'بایگانی'}
        </button>
        {g.archived && !g.show && (
          <button
            className="n-danger"
            onClick={() => {
              const slug = prompt('برای حذف پیش‌نویس استفاده‌نشده، نشانی اختصاصی را وارد کنید.', '')
              if (slug) op('delete', { slug })
            }}
          >
            حذف کنترل‌شده
          </button>
        )}
      </div>
    </div>
  )
}

export default function Editor(props: Props) {
  const [data, set] = useState<Snapshot>(),
    [error, fail] = useState('')
  const gid = props.gallery.id
  useEffect(() => {
    let active = true
    void get<Snapshot>('editor/' + gid)
      .then((v) => {
        if (active) set(v)
      })
      .catch((e) => fail(errorText(e)))
    return () => {
      active = false
    }
  }, [gid])
  return data ? (
    <Workshop {...props} start={data} />
  ) : (
    <p className="n-note">{error || 'در حال دریافت کارگاه…'}</p>
  )
}
function Workshop({ ctx, gallery: g, initial, start }: Props & { start: Snapshot }) {
  const [snap, set] = useState(start),
    [tab, show] = useState(initial || 'info'),
    [room, pick] = useState(start.doc.entry)
  const [dirty, flag] = useState(false),
    [busy, wait] = useState(false),
    [progress, tick] = useState(''),
    [feedback, note] = useState(g.feedback)
  const [error, fail] = useState('')
  const { doc: d, revision } = snap,
    admin = ctx.s.role === 'admin',
    mini = d.style.startsWith('mini-'),
    template = g.role === 'template'
  const scheduled = g.role === 'commercial' && g.future_start
  const edit =
    !g.archived &&
    (admin ||
      (g.delegated && g.review !== 'pending' && !['expired', 'suspended'].includes(g.state)))
  const cap = g.show ? g.capacity : d.slots.length
  const r = d.rooms.find((r) => r.id === room) ?? d.rooms[0]
  const params = { revision, gallery: g.id }
  const stale = g.revision !== revision
  function change(p: Partial<Doc>) {
    if (edit) {
      set({ ...snap, doc: { ...d, ...p } })
      flag(true)
    }
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  async function reload() {
    const next = await get<Snapshot>('editor/' + g.id)
    set(next)
    flag(false)
    await ctx.refresh()
  }
  async function perform(action: string, extra: Record<string, unknown> = {}, files: File[] = []) {
    if (busy || stale) return
    wait(true)
    fail('')
    try {
      let rev = revision
      if (dirty) {
        await post('save', { ...params, ...(admin ? d : { works: d.works }) })
        rev++
        flag(false)
      }
      if (action === 'upload') {
        for (const [i, file] of files.entries()) {
          await post(
            'upload',
            {
              gallery: g.id,
              revision: rev,
              ...extra,
              file,
              title: file.name.replace(/\.[^.]+$/, '').slice(0, 255) || 'اثر',
            },
            (n) => tick(fa(i + 1) + ' از ' + fa(files.length) + ' · ' + fa(n) + '٪'),
          )
          rev++
        }
      } else if (action !== 'save') {
        await post(action, { ...params, revision: rev, ...extra })
      }
      if (action === 'delete') {
        await ctx.refresh()
        ctx.go('galleries')
        return
      }
      await reload()
      ctx.notify('با موفقیت ذخیره شد.')
    } catch (e) {
      fail(errorText(e))
      ctx.notify(errorText(e))
      await ctx.refresh().catch(() => {})
    } finally {
      wait(false)
      tick('')
    }
  }
  function upload(files: File[], kind: string, replace?: string) {
    if (!files.length) return
    if (kind === 'work' && !replace && files.length + d.works.length > cap) {
      fail('تعداد فایل‌ها بیشتر از ظرفیت خالی است.')
      return
    }
    void perform('upload', { kind, replace }, files)
  }
  const args = { d, change, edit, gid: g.id }
  const tabs = [
    ['info', 'مشخصات'],
    ['rooms', 'نقشه و اتاق‌ها'],
    ['walls', 'دیوارها'],
    ...(template ? [] : [['art', 'آثار']]),
    ['review', 'بازبینی و انتشار'],
    ...(admin ? [['manage', 'مدیریت']] : []),
  ]
  return (
    <div className="n-stack">
      <div className="n-line">
        <h2>{d.title}</h2>
        <div className="n-actions">
          <Tag value={g.state} />
          <Tag value={g.review} />
          <small>
            {fa(d.works.length)} از {fa(cap)} اثر ·{' '}
            {fa(d.slots.length - d.works.filter((w) => w.slot).length)} جایگاه خالی
          </small>
        </div>
      </div>
      {g.quote.start && (
        <p className="n-note">
          پیشنهاد اجاره · {fa(g.quote.days!)} روز · {fa(g.quote.price!)} تومان · شروع{' '}
          {new Date(g.quote.start).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' })} به وقت
          تهران · ثبت قطعی هنگام انتشار یا زمان‌بندی
        </p>
      )}
      {g.feedback && <div className="n-note">نظر مدیر · {g.feedback}</div>}
      {!edit && <div className="n-note">این نسخه برای شما فقط خواندنی است.</div>}
      {error && (
        <div className="n-error" role="alert">
          {error}
        </div>
      )}
      {stale && !busy && (
        <div className="n-error">
          نسخه تازه‌ای ذخیره شده است.{' '}
          <button onClick={() => void reload()}>بارگیری آخرین نسخه</button>
        </div>
      )}
      <div className="n-actions n-tools" data-unsaved={dirty || busy || undefined}>
        {edit && (
          <button
            className="n-primary"
            disabled={busy || stale}
            onClick={() => void perform('save')}
          >
            ذخیره پیش‌نویس{dirty ? ' •' : ''}
          </button>
        )}
        {!dirty && !busy && <Links ctx={ctx} g={g} />}
        {busy && <b role="status">{progress || 'در حال ثبت…'}</b>}
      </div>
      <div className="n-actions">
        {tabs.map(([v, f]) => (
          <button
            key={v}
            className={v === tab ? 'n-primary' : 'n-muted'}
            onClick={() => {
              show(v)
              window.scrollTo(0, 0)
            }}
          >
            {f}
          </button>
        ))}
      </div>
      <fieldset className="n-stack" disabled={busy}>
        {tab === 'info' && (
          <div className="n-columns">
            <fieldset className="n-box n-stack" disabled={!admin || !edit}>
              <label>
                عنوان
                <input value={d.title} onChange={(e) => change({ title: e.target.value })} />
              </label>
              <label>
                نشانی اختصاصی
                <input dir="ltr" value={d.slug} readOnly />
              </label>
              <label>
                توضیحات
                <textarea
                  value={d.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              {g.show && <p>برگزارکننده · {g.organizer}</p>}
              {!mini && (
                <label>
                  سبک
                  <select
                    value={d.style}
                    onChange={(e) => {
                      const style = e.target.value
                      change({
                        style,
                        rooms: d.rooms.map((a) => ({
                          ...a,
                          wall:
                            style === 'classic'
                              ? 'wood'
                              : style === 'industrial'
                                ? 'brick'
                                : 'matte',
                          wall_color:
                            style === 'industrial'
                              ? '#ad694e'
                              : style === 'classic'
                                ? '#ba8f61'
                                : '#eee6d6',
                        })),
                      })
                    }}
                  >
                    <option value="main">اصلی</option>
                    <option value="custom">مدرن</option>
                    <option value="classic">کلاسیک</option>
                    <option value="industrial">صنعتی</option>
                  </select>
                </label>
              )}
            </fieldset>
            <div className="n-box n-stack">
              {(['cover', 'poster'] as const).map((k) => (
                <div key={k}>
                  {(d[k] || k === 'cover') && (
                    <img
                      className="n-picture"
                      src={d[k] ? asset(g.id, d[k]) : g.cover}
                      alt={d.title}
                    />
                  )}
                  {admin && edit && (
                    <label>
                      {k === 'cover' ? 'کاور' : 'پوستر'}
                      <input
                        type="file"
                        accept={accept}
                        onChange={(e) => upload(Array.from(e.target.files || []), k)}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === 'rooms' && (
          <Rooms d={d} change={change} r={r} pick={pick} editable={admin && !mini && edit} />
        )}
        {tab === 'walls' && <Hang {...args} admin={admin} mini={mini} r={r} pick={pick} />}
        {tab === 'art' && !template && <Works {...args} capacity={cap} upload={upload} />}
        {tab === 'manage' && admin && <AdminTools ctx={ctx} g={g} op={perform} />}
        {tab === 'review' && (
          <section className="n-box n-stack">
            <h3>مرور مجموعه · {fa(d.rooms.length)} اتاق</h3>
            <p>{d.description}</p>
            <div className="n-cards">
              {d.works.map((w) => (
                <figure key={w.id}>
                  <img className="n-picture" src={asset(g.id, w.asset)} alt={w.title} />
                  <figcaption>
                    {w.title} · {w.artist_name} · {w.visible && w.slot ? 'نصب شده' : 'پنهان'}
                  </figcaption>
                </figure>
              ))}
            </div>
            {dirty ? (
              <p>پیش از بازبینی سه‌بعدی تغییرات را ذخیره کنید.</p>
            ) : (
              edit &&
              !stale &&
              (admin ? (
                <>
                  <label>
                    توضیح برای هنرمند
                    <textarea value={feedback} onChange={(e) => note(e.target.value)} />
                  </label>
                  <div className="n-actions">
                    {g.show &&
                      [
                        ['approved', 'تأیید آثار'],
                        ['changes', 'درخواست اصلاح'],
                        ['rejected', 'رد آثار'],
                      ].map(([key, title]) => (
                        <button
                          className="n-outline"
                          key={key}
                          onClick={() => void perform(key, { feedback })}
                        >
                          {title}
                        </button>
                      ))}
                    <button
                      className="n-primary"
                      onClick={() => {
                        if (
                          confirm(
                            template
                              ? 'نسخه قالب ثبت شود؟'
                              : scheduled
                                ? 'قرارداد و این نسخه تأیید شوند؟ اکنون فقط نام و زمان نمایشگاه عمومی می‌شود. بازدید و نمایش آثار از زمان شروع قرارداد فعال خواهد شد.'
                                : 'این نسخه در دسترس عموم قرار بگیرد؟',
                          )
                        )
                          void perform(scheduled ? 'schedule' : 'publish', { feedback })
                      }}
                    >
                      {template
                        ? 'ثبت نسخه قالب'
                        : scheduled
                          ? 'تأیید و زمان‌بندی انتشار'
                          : 'تأیید و انتشار'}
                    </button>
                  </div>
                </>
              ) : (
                <button className="n-primary" onClick={() => void perform('submit')}>
                  درخواست انتشار
                </button>
              ))
            )}
          </section>
        )}
      </fieldset>
    </div>
  )
}

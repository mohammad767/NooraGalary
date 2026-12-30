import { useState } from 'react'
import { date, fa, publicLink, type Context, type Gallery, type Plan } from './types'
import { Empty, PersonName, Requests, Tag } from './Dashboard'
import { styleName } from './types'

export function Links({ ctx, g }: { ctx: Context; g: Gallery }) {
  const url = publicLink(g)
  return (
    <>
      <a
        className="n-link n-outline"
        target="_blank"
        rel="noreferrer"
        href={'/?preview=' + g.id + '&visit=1'}
      >
        پیش‌نمایش سه‌بعدی
      </a>
      {g.published && (
        <>
          <a className="n-link" href={url} target="_blank" rel="noreferrer">
            مشاهده گالری
          </a>
          <button
            type="button"
            className="n-outline"
            onClick={() =>
              navigator.clipboard
                .writeText(url)
                .then(() => ctx.notify('لینک کپی شد.'))
                .catch(() => prompt('لینک نمایشگاه', url))
            }
          >
            کپی لینک
          </button>
        </>
      )}
    </>
  )
}
export function Catalog({ ctx, shows }: { ctx: Context; shows: boolean }) {
  const { s, go, run } = ctx,
    admin = s.role === 'admin'
  const [q, set] = useState(''),
    [arch, toggle] = useState(false)
  const list = s.galleries.filter(
    (g) =>
      !!g.show === shows &&
      (!admin || g.archived === arch) &&
      (g.title + g.slug).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <div className="n-stack">
      <div className="n-fields">
        <input
          aria-label="جست‌وجو"
          placeholder="جست‌وجوی عنوان و نشانی"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {admin && (
          <div className="n-actions">
            <label>
              <input type="checkbox" checked={arch} onChange={() => toggle(!arch)} />
              بایگانی
            </label>
            {!shows && (
              <button className="n-primary" onClick={() => go('create')}>
                ساخت گالری
              </button>
            )}
            {!shows && !s.galleries.some((g) => g.template) && (
              <button onClick={() => void run('setup')}>نصب قالب‌های مینی</button>
            )}
          </div>
        )}
      </div>
      <div className="n-cards">
        {list.map((g) => (
          <article key={g.id} className="n-tile">
            <img src={g.cover} alt={g.title} />
            <div className="n-stack n-pad">
              <div className="n-line">
                <h3>{g.title}</h3>
                <Tag value={g.state} />
              </div>
              <small>
                {g.role === 'template' ? 'قالب · ' : ''}
                {styleName(g.style)} · {fa(g.rooms)} اتاق · {fa(g.count)} از {fa(g.capacity)} اثر
              </small>
              {g.ends && (
                <p>
                  {date(g.starts)} تا {date(g.ends)} · {fa(g.days || 0)} روز مانده
                </p>
              )}
              {g.show && (
                <div>
                  وضعیت آثار <Tag value={g.review} />
                </div>
              )}
              <div className="n-actions">
                <button className="n-primary" onClick={() => go('edit/' + g.id)}>
                  {shows ? 'مدیریت نمایشگاه' : 'ویرایش'}
                </button>
                {g.role !== 'template' && (
                  <button onClick={() => go('edit/' + g.id + '/art')}>مدیریت آثار</button>
                )}
                <Links ctx={ctx} g={g} />
                {admin && <button onClick={() => go('create/' + g.id)}>تکثیر معماری</button>}
                {admin && g.role === 'template' && g.template && !arch && (
                  <button
                    className="n-outline"
                    onClick={() => void run('orderable', { id: g.template, value: !g.orderable })}
                  >
                    {g.orderable ? 'توقف سفارش' : 'فعال‌سازی سفارش'}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!list.length && <Empty />}
    </div>
  )
}
export function Library({ ctx, owner }: { ctx: Context; owner?: number }) {
  const [q, set] = useState(''),
    [id, pick] = useState(0)
  const gs = ctx.s.galleries.filter((g) => g.role !== 'template' && (!owner || g.owner === owner))
  const list = ctx.s.works.filter(
    (w) =>
      (!id || id === w.gallery) &&
      gs.some((g) => g.id === w.gallery) &&
      (w.title + w.artist).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <div className="n-stack">
      <div className="n-fields">
        <input
          aria-label="جست‌وجوی آثار"
          placeholder="عنوان اثر یا نام هنرمند"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <select aria-label="انتخاب گالری" value={id} onChange={(e) => pick(+e.target.value)}>
          <option value={0}>همه گالری‌ها</option>
          {gs.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </div>
      <button className="n-outline" onClick={() => ctx.go(id ? 'edit/' + id + '/art' : 'shows')}>
        {id ? 'افزودن و مدیریت آثار' : 'انتخاب نمایشگاه برای بارگذاری'}
      </button>
      {!owner && ctx.s.unplaced.length > 0 && (
        <section className="n-box n-stack">
          <h3>آثار قدیمی بدون گالری</h3>
          <small>
            یک گالری عمومی یا خصوصی غیر‌اجاره‌ای دارای ظرفیت آزاد را در بالا انتخاب کنید.
          </small>
          {ctx.s.unplaced
            .filter((a) => (a.title + a.artist_name).toLowerCase().includes(q.toLowerCase()))
            .map((a) => {
              const target = gs.find((g) => g.id === id && g.role === 'legacy' && !g.archived)
              return (
                <div key={a.id} className="n-line">
                  <span>
                    {a.title} · {a.artist_name}
                  </span>
                  <button
                    className="n-outline"
                    disabled={!target || ctx.busy}
                    onClick={() =>
                      target &&
                      void ctx.run(
                        'attach',
                        { gallery: id, revision: target.revision, artwork: a.id },
                        'edit/' + id + '/art',
                      )
                    }
                  >
                    افزودن به کارگاه
                  </button>
                </div>
              )
            })}
        </section>
      )}
      <div className="n-cards">
        {list.map((w) => (
          <article className="n-tile n-work" key={w.id}>
            <img loading="lazy" src={w.image} alt={w.title} />
            <div className="n-line">
              <button onClick={() => ctx.go('edit/' + w.gallery + '/art')}>{w.title}</button>
              <small>{w.artist}</small>
            </div>
          </article>
        ))}
      </div>
      {!list.length && <Empty />}
    </div>
  )
}
export function People({ ctx }: { ctx: Context }) {
  const [id, pick] = useState(0),
    [q, set] = useState('')
  const { s, run } = ctx,
    a = s.artists.find((a) => a.id === id)
  if (!a)
    return (
      <div className="n-stack">
        <input
          placeholder="نام یا ایمیل"
          aria-label="نام یا ایمیل"
          onChange={(e) => set(e.target.value)}
        />
        {s.artists
          .filter((a) => (a.name + a.display + a.email).includes(q))
          .map((a) => (
            <div key={a.id} className="n-box n-line">
              <PersonName name={a.name || 'بدون نام'} avatar={a.avatar} />
              <bdi>{a.email}</bdi>
              <Tag value={a.active ? 'active' : 'suspended'} />
              <button className="n-outline" onClick={() => pick(a.id)}>
                پرونده
              </button>
            </div>
          ))}
        {!s.artists.length && <Empty />}
      </div>
    )
  const gs = s.galleries.filter((g) => g.owner === a.id)
  return (
    <div className="n-stack">
      <section className="n-box n-stack">
        <div className="n-line">
          <PersonName name={a.name} avatar={a.avatar} />
          <button onClick={() => pick(0)}>همه هنرمندان</button>
        </div>
        <p>
          {a.display} · {a.country} {a.city}
        </p>
        <p>{a.bio}</p>
        <bdi>
          {a.email} · {a.phone}
        </bdi>
        <p>
          {a.website} {a.socials}
        </p>
        <button
          className="n-outline"
          onClick={() => {
            if (confirm('وضعیت دسترسی حساب تغییر کند؟'))
              void run('account', { id, active: !a.active })
          }}
        >
          {a.active ? 'تعلیق حساب' : 'فعال‌سازی حساب'}
        </button>
      </section>
      <h3>نمایشگاه‌ها</h3>
      {gs.map((g) => (
        <button key={g.id} onClick={() => ctx.go('edit/' + g.id)}>
          {g.title}
          <Tag value={g.state} />
        </button>
      ))}
      <Contracts ctx={ctx} owner={id} />
      <h3>درخواست‌ها</h3>
      <Requests ctx={ctx} list={s.requests.filter((r) => r.artist === id)} />
      <Library key={id} ctx={ctx} owner={id} />
    </div>
  )
}
export function Contracts({ ctx, owner }: { ctx: Context; owner?: number }) {
  const [now] = useState(Date.now)
  const [status, set] = useState('')
  const list = ctx.s.contracts.filter(
    (c) =>
      (!owner || ctx.s.galleries.find((g) => g.id === c.gallery)?.owner === owner) &&
      (!status || c.state === status),
  )
  return (
    <div className="n-stack">
      <div className="n-line">
        <h3>دوره‌های اجاره</h3>
        <select aria-label="دوره" onChange={(e) => set(e.target.value)}>
          <option value="">همه</option>
          <option value="active">فعال</option>
          <option value="scheduled">آینده</option>
          <option value="expired">منقضی</option>
        </select>
      </div>
      {list.map((c) => (
        <div className="n-box n-stack" key={c.id}>
          <div className="n-line">
            <button onClick={() => ctx.go('edit/' + c.gallery)}>{c.title}</button>
            <Tag value={c.state} />
          </div>
          <p>
            {date(c.start, true)} تا {date(c.end, true)} ·{' '}
            {fa(Math.max(0, Math.ceil((Date.parse(c.end) - now) / 86400000)))} روز تا پایان
          </p>
          <small>
            {fa(c.rooms)} اتاق · {fa(c.capacity)} اثر · {fa(c.price)} تومان
          </small>
        </div>
      ))}
      {!list.length && <Empty />}
    </div>
  )
}
export function Plans({ ctx }: { ctx: Context }) {
  const [plan, edit] = useState<Plan>()
  const ts = ctx.s.galleries.filter((g) => g.role === 'template' && g.template)
  return (
    <div className="n-columns">
      <form
        key={plan?.id || 0}
        className="n-box n-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const d = Object.fromEntries(new FormData(e.currentTarget))
          if (
            confirm('شرایط این طرح برای سفارش‌های بعدی ذخیره شود؟') &&
            (await ctx.run('plan', {
              id: plan?.id,
              template: plan?.template || Number(d.template),
              days: Number(d.days),
              price: Number(d.price),
              capacity: Number(d.capacity),
              active: !!d.active,
            }))
          )
            edit(undefined)
        }}
      >
        <h3>{plan ? 'ویرایش طرح' : 'طرح جدید'}</h3>
        <label>
          قالب
          <select name="template" disabled={!!plan} defaultValue={plan?.template}>
            {ts.map((t) => (
              <option key={t.id} value={t.template!}>
                {t.title} · {fa(t.capacity)} جایگاه
              </option>
            ))}
          </select>
        </label>
        <label>
          مدت به روز
          <input type="number" name="days" min={1} required defaultValue={plan?.days} />
        </label>
        <label>
          ظرفیت آثار
          <input type="number" name="capacity" min={1} required defaultValue={plan?.capacity} />
        </label>
        <label>
          مبلغ به تومان
          <input type="number" name="price" min={0} required defaultValue={plan?.price} />
        </label>
        <label>
          <input type="checkbox" name="active" defaultChecked={plan?.active ?? true} />
          فعال
        </label>
        <button className="n-primary" disabled={ctx.busy || !ts.length}>
          ذخیره طرح
        </button>
        {plan && (
          <button type="button" onClick={() => edit(undefined)}>
            انصراف
          </button>
        )}
      </form>
      <section className="n-stack">
        {ctx.s.plans.map((p) => (
          <article key={p.id} className="n-box n-stack">
            <div className="n-line">
              <b>{ts.find((t) => t.template === p.template)?.title}</b>
              <Tag value={p.active ? 'active' : 'suspended'} />
            </div>
            <p>
              {fa(p.days)} روز · {fa(p.capacity)} اثر · {fa(p.price)} تومان
            </p>
            <button className="n-outline" onClick={() => edit(p)}>
              ویرایش
            </button>
          </article>
        ))}
        {!ctx.s.plans.length && <Empty />}
      </section>
    </div>
  )
}

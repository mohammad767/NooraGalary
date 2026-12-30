import {
  ArrowLeft,
  CalendarDays,
  Eye,
  Image as Frame,
  Users,
  Layers,
  Boxes,
  DoorOpen,
  Hourglass,
  Ellipsis,
  Clock,
} from 'lucide-react'
import { date, fa, statuses, type Context, type Inquiry } from './types'

import { styleName, monthCount } from './types'
export function Tag({ value }: { value: string }) {
  return <span className={'n-tag ' + value}>{statuses[value] ?? value}</span>
}
export function Empty() {
  return <p className="n-empty">هنوز موردی ثبت نشده است.</p>
}
export function PersonName({ name, avatar }: { name: string; avatar: string }) {
  return (
    <span className="n-person">
      {avatar ? (
        <img className="n-avatar" alt="" src={avatar} />
      ) : (
        <span className="n-avatar">{name.charAt(0)}</span>
      )}
      {name}
    </span>
  )
}
function Heading({ title, action }: { title: string; action: () => void }) {
  return (
    <div className="n-heading">
      <h2>{title}</h2>
      <button onClick={action}>
        مشاهده همه <ArrowLeft />
      </button>
    </div>
  )
}
export function Requests({ ctx, list }: { ctx: Context; list: Inquiry[] }) {
  const admin = ctx.s.role === 'admin'
  return !list.length ? (
    <Empty />
  ) : (
    <div className="n-table">
      <table>
        <thead>
          <tr>
            <th>{admin ? 'هنرمند' : 'کد پیگیری'}</th>
            <th>گالری</th>
            <th>مدت اجاره</th>
            <th>وضعیت</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const create = admin && r.status === 'approved' && !r.show
            const g = ctx.s.galleries.find((g) => g.id === r.show)
            return (
              <tr key={r.id}>
                <td>
                  {admin ? (
                    <PersonName name={r.name} avatar={r.avatar} />
                  ) : (
                    <bdi>{r.reference}</bdi>
                  )}
                </td>
                <td>
                  <bdi>{styleName(r.style)}</bdi>
                </td>
                <td>{fa(r.duration_days)} روز</td>
                <td>
                  <Tag value={g?.state === 'active' ? 'active' : r.status} />
                </td>
                <td>
                  <button
                    className={create ? 'n-primary' : 'n-outline'}
                    onClick={() => ctx.go((create ? 'new/' : 'applicant/') + r.id)}
                  >
                    {create
                      ? 'ساخت نمایشگاه'
                      : admin && r.status === 'pending'
                        ? 'بررسی'
                        : 'مشاهده'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
function Stat({ icon: Icon, label, n }: { icon: typeof Frame; label: string; n: number | null }) {
  return (
    <div>
      <i>
        <Icon />
      </i>
      <div>
        {label}
        <strong>{n === null ? '—' : fa(n)}</strong>
      </div>
    </div>
  )
}
export default function Dashboard({ ctx }: { ctx: Context }) {
  const { s, go } = ctx,
    admin = s.role === 'admin',
    m = s.stats
  const list = admin
    ? ['mini-modern', 'mini-luxury', 'mini-industrial']
        .map((k) => s.galleries.find((g) => g.role === 'template' && g.style === k))
        .filter((g) => !!g)
    : s.galleries
  const ending = s.galleries.filter(
    (g) => g.days !== null && g.days > 0 && g.days <= 7 && g.state !== 'scheduled',
  )
  return (
    <>
      {!admin && (
        <div className="n-note">
          <PersonName name={(s.me.display || s.me.name) + '، خوش آمدید'} avatar={s.me.avatar} />
        </div>
      )}
      <div className="n-stats">
        <Stat icon={Frame} label="نمایشگاه‌های فعال" n={m.active} />
        <Stat
          icon={CalendarDays}
          label={admin ? 'درخواست‌های جدید' : 'در انتظار بررسی'}
          n={s.requests.filter((r) => r.status === 'pending').length}
        />
        {admin ? (
          <>
            <Stat icon={Eye} label="بازدید این ماه" n={monthCount(m)} />
            <Stat icon={Users} label="هنرمندان" n={s.artists.length} />
          </>
        ) : (
          <>
            <Stat icon={Layers} label="آثار من" n={m.works} />
            <Stat
              icon={Boxes}
              label="ظرفیت خالی"
              n={list.reduce((v, g) => v + Math.max(0, g.capacity - g.count), 0)}
            />
          </>
        )}
      </div>
      <Heading
        title={admin ? 'گالری‌های نورا' : 'گالری‌های من'}
        action={() => go(admin ? 'galleries' : 'shows')}
      />
      <div className="n-cards">
        {list.slice(0, 3).map((g) => (
          <article key={g.id} className="n-tile">
            <a href={'#edit/' + g.id}>
              <img alt={g.title} src={g.cover} />
            </a>
            <div className="n-line">
              <small>
                <Frame />
                {admin ? fa(g.capacity) : fa(g.count) + ' از ' + fa(g.capacity)} اثر
              </small>
              <bdi>{admin ? styleName(g.style) : g.title}</bdi>
              <button aria-label={'مدیریت ' + g.title} onClick={() => go('edit/' + g.id)}>
                <Ellipsis />
              </button>
            </div>
            {!admin && (
              <div className="n-line">
                <Tag value={g.state} />
                {g.days !== null && fa(g.days) + ' روز مانده'}
                <button onClick={() => go('edit/' + g.id + '/art')}>مدیریت آثار</button>
              </div>
            )}
          </article>
        ))}
      </div>
      {!list.length && <Empty />}
      <Heading title="آخرین درخواست‌های اجاره" action={() => go('requests')} />
      <Requests ctx={ctx} list={s.requests.slice(0, 3)} />
      {admin && (
        <>
          <div className="n-heading">
            <h2>وضعیت مجموعه</h2>
            <button className="n-primary" onClick={() => go('create')}>
              ساخت گالری
            </button>
          </div>
          <div className="n-stats">
            <Stat icon={Hourglass} label="منقضی‌شده" n={m.expired} />
            <Stat icon={Layers} label="آثار" n={m.works} />
            <Stat icon={Boxes} label="گالری‌ها" n={m.galleries} />
            <Stat icon={DoorOpen} label="اتاق‌ها" n={m.rooms} />
          </div>
        </>
      )}
      <div className="n-columns">
        <section>
          <Heading title="نزدیک به پایان" action={() => go(admin ? 'contracts' : 'shows')} />
          {!ending.length ? (
            <Empty />
          ) : (
            ending.map((g) => (
              <div key={g.id}>
                <button onClick={() => go('edit/' + g.id)}>
                  <Clock />
                  {g.title} · {date(g.ends)}
                </button>
              </div>
            ))
          )}
        </section>
        <section>
          <Heading title="تازه‌ترین آثار" action={() => go('art')} />
          {!s.works.length ? (
            <Empty />
          ) : (
            s.works.slice(0, 5).map((w) => (
              <div key={w.gallery + '-' + w.id}>
                <button onClick={() => go('edit/' + w.gallery + '/art')}>
                  <img className="n-avatar" src={w.image} alt="" />
                  {w.title} · {w.artist}
                </button>
              </div>
            ))
          )}
        </section>
      </div>
    </>
  )
}

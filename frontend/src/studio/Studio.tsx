import { useEffect, useState, useCallback, useRef } from 'react'
import { Shell } from './Shell'
import { Gate, Settings } from './Account'
import Dashboard, { Empty } from './Dashboard'
import { session, post, errorText } from './api'
import { date, type Context, type Run } from './types'
import { RequestPage, Wizard, Create } from './Orders'
import { Catalog, People, Contracts, Plans, Library } from './Lists'
import Editor from './Editor'

const go = (route: string) => {
  location.hash = route
  window.scrollTo(0, 0)
}
const current = () => location.hash.slice(1) || 'home'

function Page({ ctx, route, lab }: { ctx: Context; route: string; lab: boolean }) {
  const { s, run } = ctx,
    admin = s.role === 'admin'
  const [name, id, tab] = route.split('/'),
    pk = Number(id)
  const g = s.galleries.find((g) => g.id === pk)
  switch (name) {
    case 'edit':
      return g ? <Editor key={g.id} ctx={ctx} gallery={g} initial={tab} /> : <Empty />
    case 'settings':
      return <Settings ctx={ctx} lab={lab} />
    case 'applicant':
    case 'requests':
    case 'request':
      return <RequestPage ctx={ctx} name={name} id={pk} />
    case 'shows':
    case 'galleries':
      return <Catalog ctx={ctx} shows={name === 'shows'} />
    case 'art':
      return <Library ctx={ctx} />
    case 'alerts':
      return (
        <section className="n-stack">
          <div className="n-line">
            <button className="n-outline" onClick={() => void run('read')}>
              همه را خواندم
            </button>
          </div>
          {admin && s.requests.some((r) => r.status === 'pending') && (
            <button className="n-outline" onClick={() => go('requests')}>
              درخواست‌های اجاره در انتظار بررسی
            </button>
          )}
          {admin &&
            s.galleries
              .filter((g) => g.review === 'pending')
              .map((g) => (
                <button
                  key={g.id}
                  className="n-outline"
                  onClick={() => go('edit/' + g.id + '/review')}
                >
                  بررسی آثار · {g.title}
                </button>
              ))}
          {s.notifications.map((n) => (
            <div key={n.id} className={'n-box n-line ' + (n.read ? '' : 'n-note')}>
              <b>{n.text}</b>
              <time>{date(n.time, true)}</time>
            </div>
          ))}
          {s.notifications.length === 0 && !admin && <Empty />}
        </section>
      )
  }
  if (admin)
    switch (name) {
      case 'new':
        return <Wizard ctx={ctx} id={pk} />
      case 'create':
        return <Create ctx={ctx} copy={g} />
      case 'artists':
        return <People ctx={ctx} />
      case 'plans':
        return <Plans ctx={ctx} />
      case 'contracts':
        return <Contracts ctx={ctx} />
    }
  return <Dashboard ctx={ctx} />
}
export default function Studio() {
  const role = location.pathname.includes('/admin') ? 'admin' : 'artist'
  const [data, setData] = useState<Awaited<ReturnType<typeof session>>>()
  const [route, setRoute] = useState(current),
    [msg, notify] = useState(''),
    [busy, setBusy] = useState(false)
  const lastRoute = useRef(route)
  const seq = useRef(0),
    working = useRef(false)
  const refresh = useCallback(async () => {
    const id = ++seq.current
    const next = await session()
    if (seq.current === id) setData(next)
  }, [])
  useEffect(() => {
    const load = () => void refresh().catch((e) => notify(errorText(e)))
    function nav() {
      if (current() === lastRoute.current) return
      if (
        document.querySelector('[data-unsaved]') &&
        !window.confirm('تغییرات ذخیره نشده‌اند. از کارگاه خارج می‌شوید؟')
      ) {
        history.replaceState(history.state, '', '#' + lastRoute.current)
        return
      }
      lastRoute.current = current()
      setRoute(current())
      load()
    }
    function visible() {
      if (!document.hidden && !working.current) load()
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload()
    }
    load()
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('noora-session') : null
    if (channel)
      channel.onmessage = () => {
        setData(undefined)
        notify('')
        load()
      }
    window.addEventListener('hashchange', nav)
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pageshow', restore)
    return () => {
      channel?.close()
      window.removeEventListener('hashchange', nav)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pageshow', restore)
    }
  }, [refresh])
  useEffect(() => {
    const t = setTimeout(() => notify(''), 6000)
    return () => clearTimeout(t)
  }, [msg])
  const run: Run = async (action, values, next) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      const result = await post(action, values)
      if (
        ['logout', 'logout-all', 'verify'].includes(action) &&
        typeof BroadcastChannel !== 'undefined'
      ) {
        const channel = new BroadcastChannel('noora-session')
        channel.postMessage('changed')
        channel.close()
      }
      await refresh()
      if (next) go(next.replace('$id', String(result.id)))
      notify(action === 'issue' ? 'درخواست ارسال کد ثبت شد.' : 'با موفقیت انجام شد.')
      return true
    } catch (e) {
      notify(errorText(e))
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  if (!data)
    return (
      <div dir="rtl" className="noora n-empty" role="status">
        {msg || 'در حال دریافت اطلاعات…'}
        <button onClick={() => location.reload()}>تازه‌سازی</button>
      </div>
    )
  const s = data.state
  if (!s || s.role !== role)
    return (
      <>
        <Gate lab={data.lab} role={role} other={!!s} run={run} busy={busy} />
        {(busy || msg) && (
          <div className="n-toast" role="status" dir="rtl">
            {busy ? 'در حال ثبت…' : msg}
          </div>
        )}
      </>
    )
  const ctx = { s, run, busy, refresh, go, notify }
  const page = role === 'artist' && !s?.me.name ? 'settings' : route
  return (
    <>
      <Shell ctx={ctx} route={page}>
        {role === 'artist' && !s.me.name && (
          <p className="n-note">برای شروع، پروفایل خود را تکمیل کنید.</p>
        )}
        {s.invitations.map((id) => (
          <div className="n-note n-line" key={id}>
            دعوت مدیریت برای نمایشگاه شماره {id}
            <button
              className="n-primary"
              onClick={() => void run('claim', { gallery: id }, 'shows')}
            >
              پذیرش دعوت
            </button>
          </div>
        ))}
        <Page key={page + '-' + s.me.id} ctx={ctx} route={page} lab={data.lab} />
      </Shell>
      {(busy || msg) && (
        <div className="n-toast" role="status" dir="rtl">
          {busy ? 'در حال ثبت…' : msg}
        </div>
      )}
    </>
  )
}

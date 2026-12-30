import { useState, type ReactNode } from 'react'
import {
  House,
  CalendarDays,
  Image as Frame,
  Layers,
  Users,
  FileText,
  Coins,
  Settings,
  Bell,
  Plus,
  Menu,
  PanelRightClose,
  UserRound,
  Moon,
  Sun,
  LogOut,
  GalleryHorizontalEnd,
} from 'lucide-react'
import { fa, type Context } from './types'
import './studio.css'

const adminNav = [
  ['home', 'داشبورد', House],
  ['requests', 'درخواست‌های اجاره', CalendarDays],
  ['shows', 'نمایشگاه‌ها', Frame],
  ['galleries', 'گالری‌ها و اتاق‌ها', GalleryHorizontalEnd],
  ['art', 'آثار هنری', Layers],
  ['artists', 'هنرمندان', Users],
  ['contracts', 'قراردادها', FileText],
  ['plans', 'طرح‌ها و تعرفه‌ها', Coins],
  ['settings', 'تنظیمات', Settings],
] as const
const artistNav = [
  ['home', 'داشبورد', House],
  ['shows', 'گالری‌های من', Frame],
  ['art', 'آثار من', Layers],
  ['requests', 'درخواست‌های من', CalendarDays],
  ['alerts', 'اعلان‌ها', Bell],
  ['settings', 'پروفایل من', UserRound],
] as const

export function Brand() {
  return (
    <div className="n-brand">
      <div>
        نورا<small>NOORA</small>
      </div>
      <b>N</b>
    </div>
  )
}
function Arch() {
  return (
    <svg className="n-arch" viewBox="0 0 280 250" aria-hidden="true">
      <defs>
        <linearGradient id="stone" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#f4cf77" stopOpacity=".4" />
          <stop offset="1" stopColor="#eec475" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#e8b664" stopOpacity=".38" />
          <stop offset="1" stopColor="#0b3027" stopOpacity=".04" />
        </radialGradient>
      </defs>
      <ellipse cx="140" cy="158" rx="118" ry="95" fill="url(#glow)" />
      <path d="M75 186H204L278 240H2Z" fill="url(#stone)" opacity=".38" />
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(280 0) scale(-1 1)' : ''}>
          <path d="M7 72L35 90V166L7 177Z" fill="url(#stone)" />
          <path d="M8 145L17 117L23 132L31 120L35 147V160L8 167Z" fill="#192d22" opacity=".75" />
          <circle fill="#ffd994" cx="25" cy="113" r="4" />
          <path d="M67 107L81 117V162L67 169Z" fill="url(#stone)" />
        </g>
      ))}
      <rect x="123" y="130" width="34" height="24" fill="url(#stone)" />
      <g fill="none" stroke="#cfac65" strokeWidth="1">
        <path d="M1 4Q45 18 45 87V190L1 231M279 4Q235 18 235 87V190L279 231M46 190H234M1 209L50 183H230L279 209M12 5Q42 18 48 53Q140 -51 232 53Q237 18 268 5" />
        {[0, 1, 2].map((i) => (
          <g
            key={i}
            transform={'translate(140 177) scale(' + [1, 0.74, 0.52][i] + ') translate(-140 -177)'}
          >
            <path d="M49 186V96a91 91 0 0 1 182 0v90M54 186V96a86 86 0 0 1 172 0v90M58 186V96a82 82 0 0 1 164 0v90M43 96h21v4H43zM216 96h21v4h-21zM42 186h21v5H42zM217 186h21v5h-21zM63 190H217" />
          </g>
        ))}
        <path d="M7 72L35 90V166L7 177ZM273 72L245 90V166L273 177ZM66 107L81 117V162L66 169ZM214 107L199 117V162L214 169Z" />
        <rect x="123" y="130" width="34" height="24" />
        <path
          d="M125 151l8-10 5 5 5-7 12 12M46 197l2 38m184-38-2 38M95 188l-26 57m116-57 26 57M48 219h184"
          opacity=".54"
        />
      </g>
    </svg>
  )
}

export function Shell({
  ctx,
  route,
  children,
}: {
  ctx: Context
  route: string
  children: ReactNode
}) {
  const { s, go } = ctx,
    admin = s.role === 'admin',
    links = admin ? adminNav : artistNav
  const [small, setSmall] = useState(false),
    [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('noora-theme') === 'dark')
  const [section] = route.split('/')
  function nav(key: string) {
    setOpen(false)
    go(key)
  }
  const title =
    links.find(([id]) => id === section)?.[1] ??
    (
      {
        edit: 'کارگاه گالری',
        new: 'ساخت نمایشگاه',
        alerts: 'اعلان‌ها',
        create: 'گالری جدید',
        request: 'درخواست اجاره',
        applicant: 'بررسی درخواست',
      } as Record<string, string>
    )[section]
  const total = s.requests.filter((r) => r.status === 'pending').length
  const unread =
    s.notifications.some((n) => !n.read) || (admin && total > 0 && section !== 'alerts')
  return (
    <div
      dir="rtl"
      lang="fa"
      className={
        'noora ' + (dark ? 'n-dark ' : '') + (small ? 'n-slim ' : '') + (open ? 'n-open' : '')
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      {open && (
        <button aria-label="بستن فهرست" className="n-shade" onClick={() => setOpen(false)} />
      )}
      <aside className="n-side">
        <button
          className="n-logo"
          aria-label="جمع کردن یا باز کردن منو"
          onClick={() => {
            setSmall(!small)
            setOpen(false)
          }}
        >
          <Brand />
          <PanelRightClose />
        </button>
        <nav aria-label="منوی پنل">
          {links.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              aria-current={section === key ? 'page' : undefined}
              onClick={() => nav(key)}
            >
              <Icon />
              <span>{label}</span>
              {admin && key === 'requests' && total > 0 && <b>{fa(total)}</b>}
            </button>
          ))}
        </nav>
        <Arch />
        <footer>
          <button className="n-profile" onClick={() => nav('settings')} aria-label="حساب من">
            {s.me.avatar ? <img alt="" src={s.me.avatar} /> : <UserRound />}
            <span>{admin ? 'مدیر گالری' : s.me.display || s.me.name || 'هنرمند'}</span>
          </button>
          <button
            aria-label="حالت روشن یا تاریک"
            title="روشن یا تاریک"
            onClick={() => {
              localStorage.setItem('noora-theme', dark ? 'light' : 'dark')
              setDark(!dark)
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button title="خروج" aria-label="خروج" onClick={() => void ctx.run('logout')}>
            <LogOut />
          </button>
        </footer>
      </aside>
      <main className="n-main">
        <header className="n-header">
          <button className="n-mobile" aria-label="فهرست" onClick={() => setOpen(true)}>
            <Menu />
          </button>
          <div>
            <h1>{section === 'home' ? (admin ? 'داشبورد مدیریت' : 'داشبورد هنرمند') : title}</h1>
            <time>
              {new Date().toLocaleDateString('fa-IR', {
                dateStyle: 'full',
                timeZone: 'Asia/Tehran',
              })}
            </time>
          </div>
          <div className="n-actions">
            <button className="n-bell" aria-label="اعلان‌ها" onClick={() => nav('alerts')}>
              <Bell />
              {unread && <i />}
            </button>
            <button className="n-primary" onClick={() => nav(admin ? 'new' : 'request')}>
              <Plus />
              {admin ? 'نمایشگاه جدید' : 'درخواست اجاره'}
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}

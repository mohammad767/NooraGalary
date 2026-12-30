export type Role = 'admin' | 'artist'
export const styleName = (style: string) =>
  ({
    'mini-industrial': 'Mini Industrial',
    'mini-luxury': 'Mini Luxury',
    'mini-modern': 'Mini Modern',
    main: 'گالری اصلی',
    classic: 'کلاسیک',
    custom: 'مدرن',
    industrial: 'صنعتی',
  })[style] ?? style
export interface Person {
  id: number
  name: string
  email: string
  avatar: string
  active: boolean
  bio?: string
  phone?: string
  display?: string
  city?: string
  country?: string
  website?: string
  socials?: string
}
export interface Inquiry {
  id: number
  name: string
  contact: string
  style: string
  plan: number | null
  price: number | null
  artwork_count: number
  duration_days: number
  proposed_start: string | null
  status: string
  reference: string
  notes: string
  feedback: string
  artist: number | null
  show: number | null
  created: string
  avatar: string
}
export interface Plan {
  id: number
  template: number
  capacity: number
  days: number
  price: number
  active: boolean
}
export interface Gallery {
  quote: Partial<Plan> & { start?: string; rooms?: number }
  revision: number
  listed: boolean
  id: number
  title: string
  description: string
  slug: string
  role: string
  rooms: number
  capacity: number
  count: number
  cover: string
  style: string
  published: boolean
  archived: boolean
  template: number | null
  orderable: boolean
  show: number | null
  owner: number | null
  state: string
  review: string
  starts: string
  future_start: boolean
  ends: string
  days: number | null
  feedback: string
  plan: number | null
  organizer: string
  delegated: boolean
  poster: string
  customer: number | null
  invite: string
}
export interface State {
  unplaced: { id: number; title: string; artist_name: string }[]
  steps: Record<
    string,
    {
      step: number
      owner: number
      customer: number
      name: string
      contact: string
      invite: string
      confirmed: boolean
      tid: number
      pid: number
      title: string
      slug: string
      description: string
      organizer: string
      start: string
      poster?: boolean
      cover?: boolean
    }
  >
  invitations: number[]
  works: { id: string; gallery: number; title: string; artist: string; image: string }[]
  role: Role
  me: Person
  artists: Person[]
  requests: Inquiry[]
  galleries: Gallery[]
  plans: Plan[]
  customers: { id: number; name: string; contact: string }[]
  contracts: {
    id: number
    gallery: number
    title: string
    start: string
    end: string
    capacity: number
    price: number
    rooms: number
    state: string
  }[]
  events: { at: string; label: string; target: string; actor: string }[]
  notifications: { id: number; text: string; read: boolean; time: string }[]
  stats: {
    active: number
    expired: number
    visits: { day: string; total: number }[]
    today: string
    works: number
    rooms: number
    galleries: number
  }
}
export type Nav = (route: string) => void
export type Run = (
  action: string,
  data?: Record<string, unknown>,
  next?: string,
) => Promise<boolean>
export interface Context {
  s: State
  go: Nav
  run: Run
  busy: boolean
  refresh: () => Promise<void>
  notify: (msg: string) => void
}
export const statuses: Record<string, string> = {
  pending: 'در انتظار بررسی',
  approved: 'تأیید شده',
  rejected: 'رد شده',
  draft: 'پیش‌نویس',
  changes: 'نیاز به اصلاح',
  active: 'فعال',
  expired: 'منقضی',
  scheduled: 'آینده',
  suspended: 'معلق',
  private: 'خصوصی',
  published: 'منتشر شده',
  archived: 'بایگانی',
}
export function fa(n: number) {
  return n.toLocaleString('fa-IR')
}
export function digits(t: string) {
  return t.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16))
}
export function date(t: string | null, clock = false) {
  if (!t) return '—'
  return new Date(t).toLocaleString('fa-IR', {
    timeZone: 'Asia/Tehran',
    dateStyle: 'long',
    ...(clock ? { timeStyle: 'short' } : {}),
  })
}
export function planMatches(
  p: Plan,
  request?: Pick<Inquiry, 'plan' | 'duration_days' | 'price' | 'artwork_count'>,
) {
  if (!request) return true
  if (p.days !== request.duration_days) return false
  return request.plan
    ? p.id === request.plan && p.capacity === request.artwork_count && p.price === request.price
    : p.capacity >= request.artwork_count
}

export function localInput(value: string) {
  if (!value) return ''
  const time = new Date(value)
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function visitPath(slug: string) {
  return slug === 'noora-gallery' ? '/?visit=1' : '/?exhibition=' + slug + '&visit=1'
}
export const publicLink = (g: Gallery) => location.origin + visitPath(g.slug)

export function monthCount({ visits, today }: Pick<State['stats'], 'visits' | 'today'>) {
  const calendar = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    timeZone: 'Asia/Tehran',
  })
  const month = calendar.format(new Date(today))
  const matching = visits.filter((v) => calendar.format(new Date(v.day)) === month)
  return matching.length ? matching.reduce((n, v) => n + v.total, 0) : null
}

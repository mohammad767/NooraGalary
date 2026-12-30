import { useState } from 'react'
import { validateLayout } from '../services/catalog/roomService'
import { fa, digits } from './types'
import { adjacent, link, slot, type Room, type Doc, type Change } from './design'

export function Measure({
  label,
  n,
  on,
  min,
}: {
  label: string
  n: number
  on: (n: number) => void
  min?: number
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        step="any"
        min={min}
        value={Number.isNaN(n) ? '' : n}
        onChange={(e) => on(e.target.valueAsNumber)}
      />
    </label>
  )
}
interface Props {
  d: Doc
  change: Change
  r: Room
  pick: (v: string) => void
  editable: boolean
}
function walkable(d: Doc) {
  try {
    validateLayout(
      {
        id: d.slug,
        title: d.title,
        spawnRoomId: d.entry,
        spawnLocalXZ: [d.x, d.z],
        spawnYaw: d.yaw,
        rooms: d.rooms.map((r) => ({
          ...r,
          center: [r.x, r.y, r.z],
          theme: {
            floor: r.floor_color,
            wall: r.wall_color,
            ceiling: r.ceiling_color,
            light: r.light_color,
          },
        })),
        passages: d.passages.map((p) => ({ ...p, fromRoomId: p.a, toRoomId: p.b })),
      },
      d.style.startsWith('mini-'),
    )
    return true
  } catch {
    return false
  }
}
export function MapView({ d, r, pick }: Omit<Props, 'change' | 'editable'>) {
  const x = Math.min(...d.rooms.map((a) => a.x - a.width / 2)) - 1,
    z = Math.min(...d.rooms.map((a) => a.z - a.length / 2)) - 1
  const w = Math.max(...d.rooms.map((a) => a.x + a.width / 2)) - x + 1,
    h = Math.max(...d.rooms.map((a) => a.z + a.length / 2)) - z + 1
  return (
    <svg className="n-map" viewBox={[x, z, w, h].join(' ')} aria-label="نقشه گالری">
      {d.passages.map((p) => {
        const a = d.rooms.find((a) => a.id === p.a),
          b = d.rooms.find((a) => a.id === p.b)
        return (
          a &&
          b && (
            <line
              key={p.id}
              x1={a.x}
              y1={a.z}
              x2={b.x}
              y2={b.z}
              stroke="#b59051"
              strokeWidth={p.width}
            />
          )
        )
      })}
      {d.rooms.map((a) => (
        <g
          key={a.id}
          onClick={() => pick(a.id)}
          tabIndex={0}
          role="button"
          aria-label={'انتخاب ' + a.title}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') pick(a.id)
          }}
        >
          <rect
            x={a.x - a.width / 2}
            y={a.z - a.length / 2}
            width={a.width}
            height={a.length}
            fill={a.id === r.id ? '#154637' : '#e5e9dd'}
            stroke="#a57f41"
            strokeWidth=".1"
            rx=".2"
          />
          <text
            x={a.x}
            y={a.z + 0.35}
            fontSize={Math.min(a.width, a.length) / 6}
            fontWeight="bold"
            textAnchor="middle"
            fill={a.id === r.id ? 'white' : '#14372b'}
          >
            {fa(+a.number)}
          </text>
          {a.id === d.entry && <circle cx={a.x + d.x} cy={a.z + d.z} r=".2" fill="#dfa94a" />}
        </g>
      ))}
    </svg>
  )
}
export function Rooms({ d, change, r, pick, editable }: Props) {
  const [to, setTo] = useState('')
  const other = d.rooms.filter((a) => a.id !== r.id)
  function update(p: Partial<Room>) {
    change({ rooms: d.rooms.map((a) => (a.id === r.id ? { ...a, ...p } : a)) })
  }
  function add(copy: boolean) {
    const patch = adjacent(d, r, copy)
    change(patch)
    pick(patch.rooms.at(-1)!.id)
  }
  function remove() {
    if (!other.length || !confirm('اتاق و جایگاه‌هایش حذف و آثار آن از دیوار برداشته شوند؟')) return
    change({
      rooms: other,
      entry: d.entry === r.id ? other[0].id : d.entry,
      passages: d.passages.filter((p) => p.a !== r.id && p.b !== r.id),
      slots: d.slots.filter((s) => s.room !== r.id),
      works: d.works.map((w) =>
        d.slots.some((s) => s.room === r.id && s.id === w.slot) ? { ...w, slot: '' } : w,
      ),
    })
    pick(other[0].id)
  }
  return (
    <div className="n-columns">
      <div className="n-stack">
        <div className="n-box n-stack">
          <MapView d={d} r={r} pick={pick} />
          {!walkable(d) && (
            <p className="n-error" role="alert">
              مسیر معتبر نیست. تراز اتاق‌ها، اتصال، پله و نقطه ورود را بررسی کنید.
            </p>
          )}
          <small>نقطه طلایی محل ورود است. هر واحد برابر یک متر است.</small>
          {d.rooms.map((a) => (
            <button
              key={a.id}
              className={a.id === r.id ? 'n-muted' : 'n-outline'}
              onClick={() => pick(a.id)}
            >
              {a.title} ·{' '}
              {fa(
                d.works.filter((w) => d.slots.some((s) => s.room === a.id && s.id === w.slot))
                  .length,
              )}{' '}
              اثر
            </button>
          ))}
          {editable && (
            <div className="n-actions">
              <button className="n-primary" onClick={() => add(false)}>
                افزودن اتاق
              </button>
              <button onClick={() => add(true)}>تکثیر اتاق</button>
              <button className="n-danger" disabled={!other.length} onClick={remove}>
                حذف اتاق
              </button>
            </div>
          )}
        </div>
        {editable && (
          <div className="n-box n-stack">
            <h3>اتاق ورودی</h3>
            <select
              aria-label="اتاق ورودی"
              value={d.entry}
              onChange={(e) => change({ entry: e.target.value })}
            >
              {d.rooms.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
            <div className="n-fields">
              {(['x', 'z', 'yaw'] as const).map((k, i) => (
                <Measure
                  key={k}
                  label={['ورود X', 'ورود Z', 'زاویه به رادیان'][i]}
                  n={d[k]}
                  on={(v) => change({ [k]: v })}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      {editable ? (
        <div className="n-stack">
          <div className="n-box n-stack">
            <h3>مشخصات اتاق</h3>
            <div className="n-fields">
              <label>
                نام اتاق
                <input value={r.title} onChange={(e) => update({ title: e.target.value })} />
              </label>
              <label>
                شماره اتاق
                <input
                  inputMode="numeric"
                  value={r.number}
                  onChange={(e) => update({ number: digits(e.target.value) })}
                />
              </label>
              {(['width', 'length', 'height', 'x', 'y', 'z'] as const).map((k, i) => (
                <Measure
                  key={k}
                  label={['عرض', 'طول', 'ارتفاع', 'محور X', 'تراز کف Y', 'محور Z'][i]}
                  n={r[k]}
                  on={(v) => update({ [k]: v })}
                />
              ))}
              {(['floor', 'wall', 'ceiling', 'light'] as const).map((k, i) => (
                <div key={k}>
                  <label>
                    {['کف', 'دیوار', 'سقف', 'نورپردازی'][i]}
                    <select value={r[k]} onChange={(e) => update({ [k]: e.target.value })}>
                      {Object.entries(
                        k === 'light'
                          ? { normal: 'طبیعی', soft: 'ملایم', warm: 'گرم', cool: 'سرد' }
                          : { matte: 'مات', wood: 'چوب', stone: 'سنگ', metal: 'فلز', brick: 'آجر' },
                      ).map(([v, f]) => (
                        <option value={v} key={v}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input
                    aria-label={'رنگ ' + ['کف', 'دیوار', 'سقف', 'نور'][i]}
                    type="color"
                    value={r[(k + '_color') as keyof Room]}
                    onChange={(e) => update({ [k + '_color']: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <button
              className="n-outline"
              onClick={() =>
                change({
                  slots: [
                    ...d.slots,
                    ...['front', 'back'].flatMap((w) =>
                      [-1, 1].map((x) => slot(r.id, w, (x * r.width) / 4)),
                    ),
                  ],
                })
              }
            >
              افزودن چهار جایگاه
            </button>
          </div>
          <div className="n-box n-stack">
            <h3>گذرگاه‌های اتاق</h3>
            {d.passages
              .filter((p) => p.a === r.id || p.b === r.id)
              .map((p) => (
                <section className="n-stack" key={p.id}>
                  <div className="n-line">
                    به {other.find((a) => a.id === p.a || a.id === p.b)?.title}
                    <button
                      className="n-danger"
                      onClick={() => change({ passages: d.passages.filter((x) => x !== p) })}
                    >
                      حذف گذرگاه
                    </button>
                  </div>
                  <div className="n-fields">
                    {(['width', 'height', 'steps'] as const).map((k, i) => (
                      <Measure
                        key={k}
                        label={['عرض گذرگاه', 'ارتفاع درگاه', 'تعداد پله'][i]}
                        n={p[k]}
                        on={(v) =>
                          change({
                            passages: d.passages.map((x) => (x === p ? { ...x, [k]: v } : x)),
                          })
                        }
                      />
                    ))}
                  </div>
                </section>
              ))}
            {other.length > 0 && (
              <>
                <select aria-label="مقصد گذرگاه" value={to} onChange={(e) => setTo(e.target.value)}>
                  <option value="">اتاق مقصد</option>
                  {other.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!other.some((a) => a.id === to)}
                  className="n-outline"
                  onClick={() => change({ passages: [...d.passages, link(r.id, to)] })}
                >
                  ایجاد گذرگاه
                </button>
              </>
            )}
            <small>
              برای اتصال، دو اتاق را روی یک محور قرار دهید. هر پله حداقل ۶۵ سانتی‌متر عمق و حداکثر
              ۲۵ سانتی‌متر ارتفاع دارد.
            </small>
          </div>
        </div>
      ) : (
        <p className="n-note">
          برای چیدمان، اتاق را انتخاب کنید و وارد بخش دیوارها شوید. معماری این گالری ثابت است.
        </p>
      )}
    </div>
  )
}

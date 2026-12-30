import { fitMount } from '../mini/definition'
import { useState, type DragEvent } from 'react'
import { fa } from './types'
import { asset, assign, sides, slot, type Room, type Doc, type Change, type Slot } from './design'
import { Measure } from './Floor'
import { accept } from './Orders'
import { Empty } from './Dashboard'
interface Props {
  d: Doc
  change: Change
  gid: number
  edit: boolean
}
export function Hang({
  d,
  change,
  gid,
  edit,
  r,
  admin,
  mini,
  pick,
}: Props & { r: Room; admin: boolean; mini: boolean; pick: (v: string) => void }) {
  const [wall, setWall] = useState('front'),
    [selected, select] = useState(''),
    [wid, setWork] = useState('')
  const slots = d.slots.filter((s) => s.room === r.id && s.wall === wall),
    s = slots.find((s) => s.id === selected) || slots[0]
  const work = d.works.find((w) => w.id === wid)
  const span = wall === 'front' || wall === 'back' ? r.width : r.length
  function update(p: Partial<Slot>) {
    change({ slots: d.slots.map((a) => (a === s ? { ...s, ...p } : a)) })
  }
  function place(id: string, to: string) {
    if (edit && id) {
      change({ works: assign(d.works, id, to) })
      setWork('')
    }
    select(to)
  }
  function drop(e: DragEvent, to: string) {
    e.preventDefault()
    place(e.dataTransfer.getData('text/plain'), to)
  }
  const free = admin && !mini && edit
  return (
    <div className="n-stack">
      <div className="n-box n-stack">
        <div className="n-fields">
          <label>
            اتاق
            <select value={r.id} onChange={(e) => pick(e.target.value)}>
              {d.rooms.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            دیوار
            <select value={wall} onChange={(e) => setWall(e.target.value)}>
              {Object.entries(sides).map(([v, f]) => (
                <option key={v} value={v}>
                  {f} · {fa(d.slots.filter((s) => s.room === r.id && s.wall === v).length)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          dir="ltr"
          className="n-wall"
          style={{ aspectRatio: span + '/' + r.height, backgroundColor: r.wall_color }}
        >
          {d.passages.map((p) => {
            const b = d.rooms.find(
              (b) => (p.a === r.id && b.id === p.b) || (p.b === r.id && b.id === p.a),
            )
            if (
              !b ||
              (b.x === r.x ? (b.z > r.z ? 'back' : 'front') : b.x > r.x ? 'right' : 'left') !== wall
            )
              return null
            return (
              <div
                className="n-door"
                key={p.id}
                style={{
                  width: (p.width / span) * 100 + '%',
                  height: (p.height / r.height) * 100 + '%',
                }}
              />
            )
          })}
          {slots.map((a, i) => {
            const w = d.works.find((w) => w.slot === a.id)
            const size = w?.pixels ? fitMount(a.width, a.height, w.pixels[0] / w.pixels[1]) : null
            return (
              <button
                key={a.id}
                aria-label={'جایگاه ' + fa(i + 1)}
                draggable={edit && !!w}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', w?.id || '')}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => drop(e, a.id)}
                className={a === s ? 'chosen' : ''}
                style={{
                  width: ((size?.imageWidth ?? a.width) / span) * 100 + '%',
                  height: ((size?.imageHeight ?? a.height) / r.height) * 100 + '%',
                  left:
                    50 +
                    (((wall === 'back' || wall === 'right' ? -1 : 1) * a.offset) / span) * 100 +
                    '%',
                  bottom: (a.y / r.height) * 100 + '%',
                  borderColor: a.tint,
                }}
                onClick={() => place(work?.id || '', a.id)}
              >
                {w ? <img alt={w.title} draggable={false} src={asset(gid, w.asset)} /> : fa(i + 1)}
              </button>
            )
          })}
        </div>
        <div className="n-actions">
          {slots.map((a, i) => (
            <button
              key={a.id}
              className={a === s ? 'n-primary' : 'n-muted'}
              onClick={() => place(work?.id || '', a.id)}
            >
              {fa(i + 1)} · {d.works.find((w) => w.slot === a.id)?.title || 'خالی'}
            </button>
          ))}
          {free && (
            <button
              className="n-outline"
              onClick={() => {
                const a = slot(r.id, wall, 0)
                change({ slots: [...d.slots, a] })
                select(a.id)
              }}
            >
              جایگاه تازه
            </button>
          )}
        </div>
        {edit && (
          <div className="n-fields">
            <label>
              انتخاب اثر برای نصب یا جابه‌جایی
              <select value={wid} onChange={(e) => setWork(e.target.value)}>
                <option value="">انتخاب کنید</option>
                {d.works.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.title}
                  </option>
                ))}
              </select>
            </label>
            {s && (
              <div className="n-actions">
                <button disabled={!work} className="n-primary" onClick={() => place(wid, s.id)}>
                  نصب یا تعویض
                </button>
                <button
                  onClick={() =>
                    change({
                      works: d.works.map((w) => (w.slot === s.id ? { ...w, slot: '' } : w)),
                    })
                  }
                >
                  خالی کردن
                </button>
              </div>
            )}
          </div>
        )}
        <small>
          اثر را روی جایگاه بکشید یا آن را انتخاب کنید و جایگاه را لمس کنید. اگر هر دو نصب شده باشند
          جای آن‌ها عوض می‌شود.
        </small>
        <div className="n-strip">
          {d.works.map((w) => (
            <button
              key={w.id}
              disabled={!edit}
              draggable={edit}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', w.id)}
              className={work === w ? 'n-primary' : 'n-muted'}
              onClick={() => setWork(w === work ? '' : w.id)}
            >
              <img draggable={false} src={asset(gid, w.asset)} alt="" />
              {w.title}
              {w.slot ? ' ✓' : ''}
            </button>
          ))}
        </div>
      </div>
      {s && admin && edit && (
        <div className="n-box n-stack">
          <h3>مشخصات جایگاه</h3>
          <div className="n-fields">
            {free && (
              <>
                <Measure
                  label="فاصله از محور وسط"
                  n={s.offset}
                  on={(offset) => update({ offset })}
                />
                <Measure
                  label="فاصله لبه پایین از کف"
                  n={Number((s.y - s.height / 2).toFixed(4))}
                  on={(n) => update({ y: n + s.height / 2 })}
                />
                <Measure label="عرض قاب" n={s.width} on={(width) => update({ width })} />
                <Measure label="ارتفاع قاب" n={s.height} on={(height) => update({ height })} />
              </>
            )}
            <label>
              نوع قاب
              <select value={s.frame} onChange={(e) => update({ frame: e.target.value })}>
                <option value="classic">کلاسیک</option>
                <option value="thin">باریک</option>
                <option value="none">بدون قاب</option>
              </select>
            </label>
            <label>
              رنگ قاب
              <input
                type="color"
                value={s.tint}
                onChange={(e) => update({ tint: e.target.value })}
              />
            </label>
            <label>
              <input type="checkbox" checked={s.lamp} onChange={() => update({ lamp: !s.lamp })} />
              نور اختصاصی
            </label>
            {free && (
              <button
                className="n-danger"
                onClick={() =>
                  change({
                    slots: d.slots.filter((a) => a !== s),
                    works: d.works.map((w) => (w.slot === s.id ? { ...w, slot: '' } : w)),
                  })
                }
              >
                حذف جایگاه
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
export function Works({
  d,
  change,
  gid,
  edit,
  upload,
  capacity,
}: Props & { upload: (files: File[], kind: string, replace?: string) => void; capacity: number }) {
  const [q, set] = useState('')
  const list = d.works.filter((w) =>
    (w.title + w.artist_name).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <div className="n-stack">
      {edit && (
        <label
          className="n-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            upload([...e.dataTransfer.files], 'work')
          }}
        >
          <b>بارگذاری تکی یا گروهی · {fa(Math.max(0, capacity - d.works.length))} جای خالی</b>
          <small>
            تصاویر را اینجا رها یا انتخاب کنید. حداکثر ۲۰ مگابایت و ۳۰ مگاپیکسل برای هر تصویر ثابت
          </small>
          <input
            type="file"
            accept={accept}
            multiple
            disabled={capacity <= d.works.length}
            onChange={(e) => {
              upload(Array.from(e.target.files || []), 'work')
              e.target.value = ''
            }}
          />
        </label>
      )}
      <input
        aria-label="جست‌وجوی آثار"
        placeholder="جست‌وجوی آثار"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {!list.length && <Empty />}
      {list.map((w) => {
        function update(p: Partial<typeof w>) {
          change({ works: d.works.map((a) => (a === w ? { ...w, ...p } : a)) })
        }
        return (
          <article className="n-box n-columns" key={w.id}>
            <div className="n-stack">
              <img className="n-picture" src={asset(gid, w.asset)} alt={w.title} />
              {w.pixels && (
                <small>
                  قاب خودکار ·{' '}
                  <bdi dir="ltr">
                    {fa(w.pixels[0])} × {fa(w.pixels[1])}
                  </bdi>{' '}
                  پیکسل
                </small>
              )}
              {edit && (
                <>
                  <label>
                    تعویض تصویر
                    <input
                      type="file"
                      accept={accept}
                      onChange={(e) => {
                        upload(Array.from(e.target.files || []), 'work', w.id)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <button
                    className="n-danger"
                    onClick={() => {
                      if (confirm('اثر از پیش‌نویس حذف شود؟'))
                        change({ works: d.works.filter((a) => a !== w) })
                    }}
                  >
                    حذف اثر
                  </button>
                </>
              )}
            </div>
            <fieldset className="n-stack" disabled={!edit}>
              <div className="n-fields">
                {(['title', 'artist_name', 'medium', 'material', 'dimensions'] as const).map(
                  (k, i) => (
                    <label key={k}>
                      {['عنوان اثر', 'نام هنرمند', 'تکنیک', 'متریال', 'ابعاد واقعی'][i]}
                      <input value={w[k]} onChange={(e) => update({ [k]: e.target.value })} />
                    </label>
                  ),
                )}
                <label>
                  سال خلق
                  <input
                    type="number"
                    value={w.year ?? ''}
                    onChange={(e) =>
                      update({ year: e.target.value === '' ? null : +e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                توضیحات
                <textarea
                  value={w.description}
                  onChange={(e) => update({ description: e.target.value })}
                />
              </label>
              <label>
                جایگاه نمایش
                <select
                  value={w.slot}
                  onChange={(e) => change({ works: assign(d.works, w.id, e.target.value) })}
                >
                  <option value="">بدون جایگاه</option>
                  {d.slots.map((a, i) => (
                    <option key={a.id} value={a.id}>
                      {fa(i + 1)} · {d.rooms.find((r) => r.id === a.room)?.title} ·{' '}
                      {sides[a.wall as keyof typeof sides]} ·{' '}
                      {d.works.find((x) => x.slot === a.id)?.title || 'خالی'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={w.visible}
                  onChange={() => update({ visible: !w.visible })}
                />
                نمایش پس از تأیید
              </label>
            </fieldset>
          </article>
        )
      })}
    </div>
  )
}

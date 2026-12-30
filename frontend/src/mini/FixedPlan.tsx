import { useEffect, useState } from 'react'
import { fa } from '../studio/types'
import type { MiniId } from './samples'

type Offer = { id: number; style: MiniId; days: number; capacity: number; price: number }

export function FixedPlan({ style }: { style: string }) {
  const [offers, set] = useState<Offer[]>()
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/v1/rental-requests/plans/', { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const { plans } = await r.json()
        if (!Array.isArray(plans)) throw Error()
        if (!controller.signal.aborted) {
          set(plans)
          fail(false)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [attempt])
  const choices = offers?.filter((p) => p.style === style)
  return (
    <div className="wide fixed-offer">
      <label>
        طرح اجاره
        <select key={style} name="offer" required defaultValue="">
          <option value="" disabled>
            {failed
              ? 'دریافت طرح‌ها ناموفق بود'
              : !choices
                ? 'در حال دریافت طرح‌ها…'
                : !choices.length
                  ? 'طرح فعالی برای این گالری وجود ندارد'
                  : 'یک طرح انتخاب کنید'}
          </option>
          {choices?.map((p) => (
            <option key={p.id} value={JSON.stringify(p)}>
              {fa(p.days)} روز · تا {fa(p.capacity)} اثر · {fa(p.price)} تومان
            </option>
          ))}
        </select>
      </label>
      {(failed || choices?.length === 0) && (
        <button type="button" onClick={() => retry((n) => n + 1)}>
          دریافت دوباره طرح‌ها
        </button>
      )}
    </div>
  )
}

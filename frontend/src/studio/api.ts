import type { State } from './types'
export const api = '/api/v1/studio/'
let csrf = ''
type Session = { csrf: string; state: State | null; lab: boolean }
export async function get<T>(path: string): Promise<T> {
  const res = await fetch(api + path + '/', { cache: 'no-store' })
  if (!res.ok) throw Error('دریافت اطلاعات ممکن نشد. دسترسی و اتصال را بررسی کنید.')
  return res.json()
}
export async function session() {
  const result = await get<Session>('state')
  csrf = result.csrf
  return result
}
export function post(
  action: string,
  data: Record<string, unknown> = {},
  progress?: (n: number) => void,
): Promise<{ id?: number; revision?: number }> {
  const file = data.file
  const req = new XMLHttpRequest()
  req.open('POST', api + action + '/')
  req.setRequestHeader('X-CSRFToken', csrf)
  req.timeout = 90000
  if (progress)
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded * 100) / e.total))
    }
  return new Promise((resolve, reject) => {
    req.onerror = req.ontimeout = () =>
      reject(Error('ارتباط قطع شد. پیش از تلاش دوباره، وضعیت ذخیره را بررسی کنید.'))
    req.onload = () => {
      let result
      try {
        result = JSON.parse(req.responseText)
      } catch {
        reject(Error('درخواست تکمیل نشد. صفحه را تازه کنید.'))
        return
      }
      if (req.status === 200) resolve(result)
      else reject(Error(result.error || 'عملیات انجام نشد.'))
    }
    if (file instanceof File) {
      const form = new FormData()
      form.append('file', file)
      form.append('data', JSON.stringify({ ...data, file: undefined }))
      req.send(form)
    } else {
      req.setRequestHeader('Content-Type', 'application/json')
      req.send(JSON.stringify(data))
    }
  })
}
export function errorText(error: unknown) {
  return error instanceof Error && /[آ-ی]/.test(error.message)
    ? error.message
    : 'دریافت پاسخ ممکن نشد. اتصال خود را بررسی کنید.'
}

// The static frontend has no Django session. Never send a studio cookie or
// CSRF token across sites. Store only the last counted day in this browser tab.
export async function recordVisit(apiOrigin: string, slug: string, demo: boolean) {
  const suffix = encodeURIComponent(slug) + '/' + (demo ? '?demo=1' : '')
  if (!apiOrigin) {
    const response = await fetch('/api/v1/rental-requests/token/', { cache: 'no-store' })
    if (!response.ok) return
    const { token } = await response.json()
    await fetch('/api/v1/studio/visit/' + suffix, {
      method: 'POST',
      mode: 'same-origin',
      headers: { 'X-CSRFToken': token },
    })
    return
  }
  const key = 'noora.visit.' + suffix
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date())
  try {
    if (sessionStorage.getItem(key) === day) return
  } catch {
    // Private browsing may disable storage.
  }
  const response = await fetch(apiOrigin + '/api/v1/public-visits/' + suffix, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    body: '{}',
    keepalive: true,
  })
  try {
    if (response.status === 204) sessionStorage.setItem(key, day)
  } catch {
    // Storage is optional for visits.
  }
}

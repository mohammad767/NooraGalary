export const titles = {
  'mini-modern': 'Mini Modern',
  'mini-luxury': 'Mini Luxury',
  'mini-industrial': 'Mini Industrial',
} as const
export type MiniId = keyof typeof titles
export function sampleId(search: string): MiniId | undefined {
  const id = new URLSearchParams(search).get('sample')
  return id && Object.hasOwn(titles, id) ? (id as MiniId) : undefined
}
export function directVisit(search: string) {
  const params = new URLSearchParams(search)
  return params.get('visit') === '1' && (!params.has('sample') || !!sampleId(search))
}
export function miniFov(search: string) {
  const params = new URLSearchParams(search)
  const fov = Number(params.get('fov'))
  return params.get('study') === 'entry' && [74, 70, 65, 60].includes(fov) ? fov : 74
}

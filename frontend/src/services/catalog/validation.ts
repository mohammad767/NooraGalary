import { CatalogError } from './types.ts'
import type { Position3 } from '../../features/gallery/gallery.types'

export function invalid(path: string, expectation: string): never {
  throw new CatalogError('invalid-data', `${path}: ${expectation}`)
}

export function record(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    invalid(path, 'expected an object')
  }
  return value as Record<string, unknown>
}

export function list(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) invalid(path, `expected at most ${max} entries`)
  return value
}

export function string(value: unknown, path: string, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim()) || value.length > 20000) {
    invalid(path, 'expected a valid string')
  }
  return value
}

export function identifier(value: unknown, path: string): string {
  const id = string(value, path)
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(id) || Object.hasOwn(Object.prototype, id)) {
    invalid(path, 'expected a lowercase slug or UUID')
  }
  return id
}

export function finite(value: unknown, path: string, min = -10000, max = 10000): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    invalid(path, `expected a finite number in [${min}, ${max}]`)
  }
  return value
}

export function integer(value: unknown, path: string, min: number, max: number): number {
  const result = finite(value, path, min, max)
  if (!Number.isInteger(result)) invalid(path, 'expected an integer')
  return result
}

export function vector3(value: unknown, path: string): Position3 {
  if (!Array.isArray(value) || value.length !== 3) invalid(path, 'expected [x, y, z]')
  return [
    finite(value[0], path + '[0]'),
    finite(value[1], path + '[1]'),
    finite(value[2], path + '[2]'),
  ]
}

export function vector2(value: unknown, path: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) invalid(path, 'expected [x, z]')
  return [finite(value[0], path + '[0]'), finite(value[1], path + '[1]')]
}

export function color(value: unknown, path: string): string {
  const result = string(value, path)
  if (!/^#[0-9a-f]{6}$/i.test(result)) invalid(path, 'expected #RRGGBB')
  return result
}

export function optionalString(value: unknown, path: string): string | undefined {
  return value === undefined || value === null ? undefined : string(value, path, true)
}

/** Only an absolute HTTP(S) URL or a root-relative API-origin path is permitted. */
export function httpUrl(value: unknown, path: string, apiOrigin?: string): string {
  const raw = string(value, path)
  // Reject protocol-relative URLs, credentials, whitespace and ambiguous slash/backslash paths.
  if (/\s|\\/.test(raw) || raw.startsWith('//')) invalid(path, 'expected an HTTP(S) URL')
  if (!/^https?:\/\//i.test(raw) && !(apiOrigin && raw.startsWith('/'))) {
    invalid(path, 'expected an absolute HTTP(S) URL or a root-relative asset path')
  }
  let url: URL
  try {
    url = new URL(raw, apiOrigin)
  } catch {
    return invalid(path, 'expected a valid HTTP(S) URL')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    invalid(path, 'expected a public HTTP(S) URL without credentials')
  }
  return url.href
}

export function unique<T extends { id: string }>(entries: T[], path: string): T[] {
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    invalid(path, 'duplicate identifier')
  }
  return entries
}

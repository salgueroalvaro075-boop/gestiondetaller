import { LOGIN_DOMAIN } from './constants'

export function normalizeUsername(v: string): string {
  return v.trim().toLowerCase()
}

/** Devuelve un mensaje de error o null si el ID es válido. */
export function validateUsername(v: string): string | null {
  const u = normalizeUsername(v)
  if (u.length < 3 || u.length > 30) return 'El ID de usuario debe tener entre 3 y 30 caracteres.'
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(u)) return 'El ID solo puede tener letras sin tilde, números, punto, guion y guion bajo.'
  return null
}

/** Acepta un correo completo o un ID de usuario y devuelve el correo con el que inicia sesión Supabase. */
export function toLoginEmail(identifier: string): string {
  const t = identifier.trim()
  return t.includes('@') ? t : `${normalizeUsername(t)}@${LOGIN_DOMAIN}`
}

import { supabase, supabaseSignUp } from '../lib/supabase'
import { check, translateError } from '../lib/errors'
import { normalizeUsername, toLoginEmail, validateUsername } from '../lib/loginId'
import type { Profile, Role } from '../types'

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('full_name')
  check(error)
  return (data ?? []) as Profile[]
}

export async function createUser(input: {
  full_name: string
  username: string
  password: string
  role: Role
  specialty: string | null
}): Promise<void> {
  const bad = validateUsername(input.username)
  if (bad) throw new Error(bad)
  const username = normalizeUsername(input.username)
  const { data, error } = await supabaseSignUp.auth.signUp({
    email: toLoginEmail(username),
    password: input.password,
    options: { data: { full_name: input.full_name.trim(), username } },
  })
  if (error) throw new Error(translateError(error.message))
  const user = data.user
  if (!user) throw new Error('No se pudo crear el usuario.')
  if (user.identities && user.identities.length === 0) throw new Error('Ya existe un usuario con ese ID.')
  try { await supabaseSignUp.auth.signOut({ scope: 'local' }) } catch { /* sin sesión persistente: no importa */ }

  // El trigger ya creó el perfil como "técnico". El administrador asigna el rol real:
  const { error: e2 } = await supabase
    .from('profiles')
    .update({ role: input.role, specialty: input.specialty, full_name: input.full_name.trim() })
    .eq('id', user.id)
  check(e2)
}

export async function updateProfile(
  id: string,
  input: { full_name?: string; role?: Role; specialty?: string | null; is_active?: boolean },
): Promise<void> {
  const { error } = await supabase.from('profiles').update(input).eq('id', id)
  check(error)
}

export async function changePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(translateError(error.message))
}

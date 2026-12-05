export function translateError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('row-level security') || m.includes('permission denied'))
    return 'No tienes permiso para realizar esta acción.'
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.'
  if (m.includes('email not confirmed'))
    return 'El correo no está confirmado. En Supabase desactiva "Confirm email" (ver instrucciones).'
  if (m.includes('duplicate key') && m.includes('plate')) return 'Ya existe un camión registrado con esa placa.'
  if (m.includes('duplicate key') && m.includes('document'))
    return 'Ya existe un cliente con ese documento o NIT.'
  if (m.includes('duplicate key')) return 'Ya existe un registro con esos datos.'
  if (m.includes('violates foreign key')) return 'Este registro está relacionado con otros datos y no se puede modificar así.'
  if (m.includes('user already registered')) return 'Ya existe un usuario con ese correo.'
  if (m.includes('password should be at least')) return 'La contraseña es demasiado corta (mínimo 6 caracteres).'
  if (m.includes('failed to fetch') || m.includes('networkerror')) return 'No hay conexión con el servidor. Revisa tu internet.'
  return message
}

export function errMsg(e: unknown): string {
  if (e instanceof Error) return translateError(e.message)
  if (typeof e === 'object' && e && 'message' in e) return translateError(String((e as { message: unknown }).message))
  return 'Ocurrió un error inesperado.'
}

export function check(error: { message: string } | null): void {
  if (error) throw new Error(translateError(error.message))
}

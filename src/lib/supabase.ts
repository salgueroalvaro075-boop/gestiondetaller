import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// Cliente normal: conserva la sesión de quien inició sesión.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'sin-configurar')

// Segundo cliente (misma URL y misma clave pública): se usa SOLO para crear cuentas
// nuevas con signUp sin cerrar la sesión del administrador.
export const supabaseSignUp = createClient(url ?? 'http://localhost', key ?? 'sin-configurar', {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: 'sb-alta-usuarios-temporal',
  },
})

export const BUCKET = 'documentos-taller'

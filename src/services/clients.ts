import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type { Client } from '../types'

export interface ClientInput {
  name: string
  document_id: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
}

export async function listClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from('clients')
    .select('*, creator:profiles!created_by(full_name)')
    .order('name')
    .limit(2000)
  check(error)
  return (data ?? []) as Client[]
}

export async function listClientOptions(): Promise<{ id: string; name: string; document_id: string | null }[]> {
  const { data, error } = await supabase.rpc('list_client_options')
  check(error)
  return (data ?? []) as { id: string; name: string; document_id: string | null }[]
}

export async function saveClient(input: ClientInput, id?: string): Promise<Client> {
  const q = id
    ? supabase.from('clients').update(input).eq('id', id)
    : supabase.from('clients').insert(input)
  const { data, error } = await q.select().single()
  check(error)
  return data as Client
}

export async function getClient(id: string): Promise<Client> {
  const { data, error } = await supabase.from('clients').select('*').eq('id', id).single()
  check(error)
  return data as Client
}

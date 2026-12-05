import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type { Truck } from '../types'

export interface TruckInput {
  client_id: string
  plate: string
  brand: string
  model: string
  year: number | null
  truck_type: string | null
  mileage: number | null
  notes: string | null
}

export async function listTrucks(): Promise<Truck[]> {
  const { data, error } = await supabase
    .from('trucks')
    .select('*, client:clients(name)')
    .order('plate')
    .limit(2000)
  check(error)
  return (data ?? []) as Truck[]
}

export async function listTrucksByClient(clientId: string): Promise<Truck[]> {
  const { data, error } = await supabase.from('trucks').select('*').eq('client_id', clientId).order('plate')
  check(error)
  return (data ?? []) as Truck[]
}

export async function saveTruck(input: TruckInput, id?: string): Promise<void> {
  const payload = { ...input, plate: input.plate.trim().toUpperCase() }
  const { error } = id
    ? await supabase.from('trucks').update(payload).eq('id', id)
    : await supabase.from('trucks').insert(payload)
  check(error)
}

import { Injectable, inject } from '@angular/core';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { NewRawMaterial, RawMaterial, RawMaterialUpdate } from '../models/raw-material';

// Each method throws a readable Error if Supabase returns an error,
// so components can just use try / catch.
@Injectable({ providedIn: 'root' })
export class RawMaterialsService {
  private readonly supabase = inject(SupabaseService).client;

  async list(): Promise<RawMaterial[]> {
    const { data, error } = await this.supabase
      .from('raw_materials')
      .select('*')
      .order('name');
    if (error) throw toError(error);
    return data as RawMaterial[];
  }

  async create(material: NewRawMaterial): Promise<RawMaterial> {
    const { data, error } = await this.supabase
      .from('raw_materials')
      .insert(material)
      .select()
      .single();
    if (error) throw toError(error);
    return data as RawMaterial;
  }

  async update(id: number, changes: RawMaterialUpdate): Promise<RawMaterial> {
    const { data, error } = await this.supabase
      .from('raw_materials')
      .update(changes)
      .eq('id', id)
      .select()
      .single();
    if (error) throw toError(error);
    return data as RawMaterial;
  }
}

// Turn Postgres error codes into messages a shop user understands.
function toError(error: PostgrestError): Error {
  if (error.code === '23505') return new Error('A raw material with this name already exists.');
  if (error.code === '42501') return new Error('You do not have permission to do this.');
  // .single() with no row returned: usually RLS blocked the change.
  if (error.code === 'PGRST116') return new Error('Change not saved. You may not have permission.');
  return new Error(error.message);
}

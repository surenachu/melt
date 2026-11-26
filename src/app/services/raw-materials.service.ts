import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { NewRawMaterial, RawMaterial, RawMaterialUpdate } from '../models/raw-material';

const DUPLICATE = 'A raw material with this name already exists.';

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
    if (error) throw toError(error, DUPLICATE);
    return data as RawMaterial[];
  }

  async create(material: NewRawMaterial): Promise<RawMaterial> {
    const { data, error } = await this.supabase
      .from('raw_materials')
      .insert(material)
      .select()
      .single();
    if (error) throw toError(error, DUPLICATE);
    return data as RawMaterial;
  }

  async update(id: number, changes: RawMaterialUpdate): Promise<RawMaterial> {
    const { data, error } = await this.supabase
      .from('raw_materials')
      .update(changes)
      .eq('id', id)
      .select()
      .single();
    if (error) throw toError(error, DUPLICATE);
    return data as RawMaterial;
  }
}

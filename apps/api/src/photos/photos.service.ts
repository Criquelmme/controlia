import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EntitlementService } from '../entitlements/entitlement.service';
import { SupabaseService } from '../supabase/supabase.service';
import type { UploadPhotoDto } from './photos.dto';

export type StoredPhoto = {
  id: string;
  kind: 'product' | 'supplier';
  entityId: string | null;
  mime: string;
  createdAt: string;
};

@Injectable()
export class PhotosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly entitlements: EntitlementService,
  ) {}

  /**
   * Sincroniza una foto al servidor. SOLO con licencia activa.
   * Se guarda el contenido en base64. Idempotente por (owner, id local).
   */
  async upload(owner: string, dto: UploadPhotoDto): Promise<StoredPhoto> {
    const entitlement = await this.entitlements.get(owner);
    if (!entitlement.active) {
      throw new ForbiddenException(
        'Sincronizar fotos en el servidor requiere licencia activa.',
      );
    }

    const row = {
      owner,
      kind: dto.kind,
      entity_id: dto.entityId ?? null,
      local_id: dto.id,
      base64: dto.base64,
      mime: dto.mime ?? 'image/jpeg',
      local_uri: dto.localUri ?? null,
      created_at: dto.createdAt ?? new Date().toISOString(),
      synced_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase.adminClient
      .from('photos')
      .upsert(row, { onConflict: 'owner,local_id' })
      .select('id,kind,entity_id,mime,created_at')
      .single();

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos guardar la foto en el servidor. Intenta nuevamente.',
      );
    }

    return {
      id: data.id as string,
      kind: data.kind as 'product' | 'supplier',
      entityId: (data.entity_id as string | null) ?? null,
      mime: data.mime as string,
      createdAt: data.created_at as string,
    };
  }

  /** Lista fotos sincronizadas del usuario. Requiere licencia activa. */
  async list(owner: string, kind?: 'product' | 'supplier'): Promise<StoredPhoto[]> {
    const entitlement = await this.entitlements.get(owner);
    if (!entitlement.active) {
      throw new ForbiddenException(
        'Ver fotos sincronizadas requiere licencia activa.',
      );
    }

    let query = this.supabase.adminClient
      .from('photos')
      .select('id,kind,entity_id,mime,created_at')
      .eq('owner', owner)
      .order('created_at', { ascending: false });

    if (kind) query = query.eq('kind', kind);

    const { data, error } = await query;
    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos listar las fotos. Intenta nuevamente.',
      );
    }

    return (data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as 'product' | 'supplier',
      entityId: (row.entity_id as string | null) ?? null,
      mime: row.mime as string,
      createdAt: row.created_at as string,
    }));
  }
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import type { SessionUser } from './session-user';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AuthenticatedRequest = {
  headers: Record<string, string | string[] | undefined>;
  user?: SessionUser;
};

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers['authorization'];
    const value = Array.isArray(header) ? header[0] : header;
    if (!value?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Inicia sesión para continuar.');
    }

    const token = value.slice('Bearer '.length).trim();
    if (!token) throw new UnauthorizedException('Inicia sesión para continuar.');

    let user:
      | { id: string; email?: string; app_metadata?: Record<string, unknown> }
      | null = null;
    try {
      const { data, error } = await this.supabase.authClient.auth.getUser(token);
      if (error || !data.user?.email) {
        throw new UnauthorizedException('Tu sesión terminó. Vuelve a iniciar sesión.');
      }
      user = data.user;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('No pudimos verificar tu sesión. Intenta nuevamente.');
    }
    if (!user?.email) {
      throw new UnauthorizedException('Tu sesión terminó. Vuelve a iniciar sesión.');
    }

    const assignedOwner = user.app_metadata?.shop_owner;
    if (
      assignedOwner !== undefined &&
      (typeof assignedOwner !== 'string' || !UUID.test(assignedOwner))
    ) {
      throw new UnauthorizedException('Tu cuenta no tiene acceso a esta tienda.');
    }

    request.user = {
      userId: user.id,
      shopOwnerId: assignedOwner ?? user.id,
      displayName: user.email,
      email: user.email,
    };
    return true;
  }
}

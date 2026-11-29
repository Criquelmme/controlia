import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { SessionUser } from './session-user';
import type { AuthenticatedRequest } from './supabase-auth.guard';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) throw new Error('CurrentUser used without SupabaseAuthGuard');
    return request.user;
  },
);

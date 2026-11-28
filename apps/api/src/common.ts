import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role, User } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from './prisma.service';

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const Me = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest().user,
);

/** Garde globale : toute route exige un utilisateur connecté et non banni, sauf @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const targets = [ctx.getHandler(), ctx.getClass()];
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (token) {
      try {
        const { sub } = await this.jwt.verifyAsync<{ sub: string }>(token);
        const user = await this.prisma.user.findUnique({ where: { id: sub } });
        if (user && !user.banned) req.user = user;
      } catch {
        // jeton invalide ou expiré : traité comme anonyme
      }
    }
    if (this.reflector.getAllAndOverride<boolean>('public', targets)) return true;
    if (!req.user) throw new UnauthorizedException('Connexion requise');
    const roles = this.reflector.getAllAndOverride<Role[]>('roles', targets);
    if (roles && !roles.includes(req.user.role)) throw new ForbiddenException('Accès refusé');
    return true;
  }
}

export function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new BadRequestException(
      r.error.issues.map((i) => `${i.path.join('.') || 'requête'} : ${i.message}`).join(' ; '),
    );
  }
  return r.data;
}

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date attendue au format AAAA-MM-JJ');
export const cents = z.number().int().min(0).max(100_000_000);

export function publicUser({ passwordHash, ...u }: User) {
  return u;
}

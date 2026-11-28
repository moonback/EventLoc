import { Body, ConflictException, Controller, ForbiddenException, Get, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Me, Public, parse, publicUser } from './common';
import { PrismaService } from './prisma.service';

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8, '8 caractères minimum').max(200),
  name: z.string().trim().min(2).max(100),
  // ADMIN ne peut pas être choisi à l'inscription : il est créé par le seed.
  role: z.enum(['CLIENT', 'RENTER']),
});
const loginSchema = z.object({ email: z.string().email().toLowerCase(), password: z.string() });

@Controller('auth')
export class AuthController {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  private session(user: User) {
    return { token: this.jwt.sign({ sub: user.id }), user: publicUser(user) };
  }

  @Public()
  @Post('register')
  async register(@Body() body: unknown) {
    const { password, ...data } = parse(registerSchema, body);
    if (await this.prisma.user.findUnique({ where: { email: data.email } })) {
      throw new ConflictException('Un compte existe déjà avec cet e-mail');
    }
    const user = await this.prisma.user.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
    });
    return this.session(user);
  }

  @Public()
  @Post('login')
  async login(@Body() body: unknown) {
    const { email, password } = parse(loginSchema, body);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('E-mail ou mot de passe incorrect');
    }
    if (user.banned) throw new ForbiddenException('Ce compte est suspendu');
    return this.session(user);
  }

  @Get('me')
  async me(@Me() me: User) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId: me.id } });
    return { ...publicUser(me), shop };
  }
}

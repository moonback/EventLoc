import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { Me, Roles, parse } from './common';
import { MarketService } from './market.service';
import { PrismaService } from './prisma.service';

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, 'minuscules, chiffres et tirets uniquement').max(100),
});

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private prisma: PrismaService,
    private market: MarketService,
  ) {}

  @Get('stats')
  async stats() {
    const [users, renters, shops, products, byStatus, money] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: 'RENTER' } }),
      this.prisma.shop.count(),
      this.prisma.product.count(),
      this.prisma.booking.groupBy({ by: ['status'], _count: true }),
      this.prisma.booking.aggregate({
        where: { status: { in: ['PAID', 'COMPLETED'] } },
        _sum: { totalCents: true, commissionCents: true },
      }),
    ]);
    return {
      users,
      renters,
      shops,
      products,
      bookingsByStatus: Object.fromEntries(byStatus.map((b) => [b.status, b._count])),
      volumeCents: money._sum.totalCents ?? 0,
      commissionCents: money._sum.commissionCents ?? 0,
    };
  }

  // ---------- Utilisateurs ----------

  @Get('users')
  users() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, name: true, role: true, banned: true, createdAt: true, shop: { select: { name: true } } },
    });
  }

  @Patch('users/:id')
  updateUser(@Me() me: User, @Param('id') id: string, @Body() body: unknown) {
    if (id === me.id) throw new BadRequestException('Vous ne pouvez pas modifier votre propre compte ici');
    const data = parse(z.object({ role: z.enum(['CLIENT', 'RENTER', 'ADMIN']).optional(), banned: z.boolean().optional() }), body);
    return this.prisma.user.update({ where: { id }, data, select: { id: true, role: true, banned: true } });
  }

  // ---------- Annonces ----------

  @Get('products')
  products() {
    return this.prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      include: { category: true, shop: { select: { name: true } } },
    });
  }

  @Patch('products/:id')
  moderate(@Param('id') id: string, @Body() body: unknown) {
    const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }), body);
    return this.prisma.product.update({ where: { id }, data: { status } });
  }

  // ---------- Catégories ----------

  @Post('categories')
  async createCategory(@Body() body: unknown) {
    const data = parse(categorySchema, body);
    if (await this.prisma.category.findUnique({ where: { slug: data.slug } })) throw new ConflictException('Slug déjà utilisé');
    return this.prisma.category.create({ data });
  }

  @Patch('categories/:id')
  updateCategory(@Param('id') id: string, @Body() body: unknown) {
    return this.prisma.category.update({ where: { id }, data: parse(categorySchema.partial(), body) });
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id') id: string) {
    if (await this.prisma.product.count({ where: { categoryId: id } })) {
      throw new ConflictException('Catégorie utilisée par des annonces');
    }
    await this.prisma.category.delete({ where: { id } });
    return { ok: true };
  }

  // ---------- Réservations & paiements ----------

  @Get('bookings')
  bookings() {
    return this.prisma.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        client: { select: { name: true, email: true } },
        product: { select: { title: true, shop: { select: { name: true } } } },
      },
    });
  }

  // ---------- Commission ----------

  @Get('settings')
  async settings() {
    return { commissionPercent: await this.market.commissionPercent() };
  }

  @Put('settings')
  async saveSettings(@Body() body: unknown) {
    const { commissionPercent } = parse(z.object({ commissionPercent: z.number().int().min(0).max(50) }), body);
    await this.prisma.setting.upsert({
      where: { key: 'commissionPercent' },
      create: { key: 'commissionPercent', value: String(commissionPercent) },
      update: { value: String(commissionPercent) },
    });
    return { commissionPercent };
  }
}

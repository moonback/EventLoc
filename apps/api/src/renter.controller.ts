import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { Me, Roles, cents, parse } from './common';
import { MarketService } from './market.service';
import { PaymentsService } from './payments';
import { PrismaService } from './prisma.service';

const shopSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).default(''),
  city: z.string().trim().min(2).max(100),
});

const productSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  categoryId: z.string(),
  imageUrl: z.union([z.string().url().max(1000), z.literal('')]).default(''),
  city: z.string().trim().min(2).max(100),
  pricePerDayCents: cents.min(100),
  stock: z.number().int().min(1).max(10_000),
  deliveryAvailable: z.boolean().default(false),
  deliveryPriceCents: cents.default(0),
  installationPriceCents: cents.default(0),
});

/** Espace loueur : chaque route ne touche que la boutique de l'utilisateur connecté. */
@Roles('RENTER')
@Controller('renter')
export class RenterController {
  constructor(
    private prisma: PrismaService,
    private market: MarketService,
    private payments: PaymentsService,
  ) {}

  private async myShop(me: User) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId: me.id } });
    if (!shop) throw new BadRequestException("Créez d'abord votre boutique");
    return shop;
  }

  @Get('shop')
  async getShop(@Me() me: User) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId: me.id } });
    return { shop, paymentsSimulated: this.payments.simulated };
  }

  @Put('shop')
  saveShop(@Me() me: User, @Body() body: unknown) {
    const data = parse(shopSchema, body);
    return this.prisma.shop.upsert({ where: { ownerId: me.id }, create: { ...data, ownerId: me.id }, update: data });
  }

  // ---------- Produits ----------

  @Get('products')
  async products(@Me() me: User) {
    const shop = await this.myShop(me);
    return this.prisma.product.findMany({
      where: { shopId: shop.id },
      orderBy: { createdAt: 'desc' },
      include: { category: true },
    });
  }

  private async ownProduct(me: User, id: string) {
    const p = await this.prisma.product.findUnique({ where: { id }, include: { shop: true } });
    if (!p || p.shop.ownerId !== me.id) throw new NotFoundException('Produit introuvable');
    return p;
  }

  @Post('products')
  async createProduct(@Me() me: User, @Body() body: unknown) {
    const shop = await this.myShop(me);
    return this.prisma.product.create({ data: { ...parse(productSchema, body), shopId: shop.id } });
  }

  @Put('products/:id')
  async updateProduct(@Me() me: User, @Param('id') id: string, @Body() body: unknown) {
    await this.ownProduct(me, id);
    // Le statut (modération) n'est pas modifiable par le loueur.
    return this.prisma.product.update({ where: { id }, data: parse(productSchema, body) });
  }

  @Delete('products/:id')
  async deleteProduct(@Me() me: User, @Param('id') id: string) {
    await this.ownProduct(me, id);
    const used = await this.prisma.booking.count({ where: { productId: id } }) + (await this.prisma.quote.count({ where: { productId: id } }));
    if (used) throw new ConflictException('Ce produit a un historique de réservations ou devis : modifiez son stock plutôt que de le supprimer');
    await this.prisma.product.delete({ where: { id } });
    return { ok: true };
  }

  // ---------- Réservations ----------

  @Get('bookings')
  async bookings(@Me() me: User) {
    return this.prisma.booking.findMany({
      where: { product: { shop: { ownerId: me.id } } },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, email: true } },
        product: { select: { id: true, title: true } },
      },
    });
  }

  private async ownBooking(me: User, id: string) {
    const b = await this.prisma.booking.findUnique({ where: { id }, include: { product: { include: { shop: true } } } });
    if (!b || b.product.shop.ownerId !== me.id) throw new NotFoundException('Réservation introuvable');
    return b;
  }

  @Post('bookings/:id/accept')
  accept(@Me() me: User, @Param('id') id: string) {
    return this.market.serial(async (tx) => {
      const b = await tx.booking.findUnique({ where: { id }, include: { product: { include: { shop: true } } } });
      if (!b || b.product.shop.ownerId !== me.id) throw new NotFoundException('Réservation introuvable');
      if (b.status !== 'PENDING') throw new BadRequestException('Réservation déjà traitée');
      await this.market.assertAvailable(tx, b.productId, b.startDate, b.endDate, b.quantity);
      return tx.booking.update({
        where: { id },
        data: { status: 'ACCEPTED', ...(await this.market.snapshot(tx, b.totalCents)) },
      });
    });
  }

  @Post('bookings/:id/refuse')
  async refuse(@Me() me: User, @Param('id') id: string) {
    const b = await this.ownBooking(me, id);
    if (b.status !== 'PENDING') throw new BadRequestException('Réservation déjà traitée');
    return this.prisma.booking.update({ where: { id }, data: { status: 'REFUSED' } });
  }

  @Post('bookings/:id/complete')
  async complete(@Me() me: User, @Param('id') id: string) {
    const b = await this.ownBooking(me, id);
    if (b.status !== 'PAID') throw new BadRequestException('Seule une réservation payée peut être terminée');
    return this.prisma.booking.update({ where: { id }, data: { status: 'COMPLETED' } });
  }

  // ---------- Devis ----------

  @Get('quotes')
  quotes(@Me() me: User) {
    return this.prisma.quote.findMany({
      where: { product: { shop: { ownerId: me.id } } },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
        product: { select: { id: true, title: true } },
      },
    });
  }

  @Post('quotes/:id/propose')
  async propose(@Me() me: User, @Param('id') id: string, @Body() body: unknown) {
    const { priceCents, renterMessage } = parse(
      z.object({ priceCents: cents.min(100), renterMessage: z.string().trim().max(2000).default('') }),
      body,
    );
    const q = await this.prisma.quote.findUnique({ where: { id }, include: { product: { include: { shop: true } } } });
    if (!q || q.product.shop.ownerId !== me.id) throw new NotFoundException('Devis introuvable');
    if (!['REQUESTED', 'PROPOSED'].includes(q.status)) throw new BadRequestException('Devis déjà traité');
    return this.prisma.quote.update({ where: { id }, data: { priceCents, renterMessage, status: 'PROPOSED' } });
  }

  @Post('quotes/:id/decline')
  async declineQuote(@Me() me: User, @Param('id') id: string) {
    const q = await this.prisma.quote.findUnique({ where: { id }, include: { product: { include: { shop: true } } } });
    if (!q || q.product.shop.ownerId !== me.id) throw new NotFoundException('Devis introuvable');
    if (!['REQUESTED', 'PROPOSED'].includes(q.status)) throw new BadRequestException('Devis déjà traité');
    return this.prisma.quote.update({ where: { id }, data: { status: 'DECLINED' } });
  }

  // ---------- Revenus & Stripe ----------

  @Get('stats')
  async stats(@Me() me: User) {
    const where = { product: { shop: { ownerId: me.id } } };
    const paid = await this.prisma.booking.aggregate({
      where: { ...where, status: { in: ['PAID', 'COMPLETED'] } },
      _sum: { totalCents: true, commissionCents: true },
      _count: true,
    });
    const pending = await this.prisma.booking.count({ where: { ...where, status: 'PENDING' } });
    const quotes = await this.prisma.quote.count({ where: { ...where, status: 'REQUESTED' } });
    const gross = paid._sum.totalCents ?? 0;
    const commission = paid._sum.commissionCents ?? 0;
    return {
      grossCents: gross,
      commissionCents: commission,
      netCents: gross - commission,
      paidBookings: paid._count,
      pendingBookings: pending,
      pendingQuotes: quotes,
      commissionPercent: await this.market.commissionPercent(),
    };
  }

  @Post('stripe/onboard')
  async onboard(@Me() me: User) {
    return this.payments.onboard(await this.myShop(me));
  }

  @Get('stripe/status')
  async stripeStatus(@Me() me: User) {
    return this.payments.refreshStatus(await this.myShop(me));
  }
}

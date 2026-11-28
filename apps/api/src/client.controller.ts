import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { Me, day, parse } from './common';
import { MarketService } from './market.service';
import { PaymentsService } from './payments';
import { PrismaService } from './prisma.service';
import { computeTotal, rentalDays } from './pricing';

const rentalSchema = z.object({
  productId: z.string(),
  startDate: day,
  endDate: day,
  quantity: z.number().int().min(1).max(1000),
  delivery: z.boolean().default(false),
  installation: z.boolean().default(false),
  address: z.string().trim().max(300).default(''),
});

/** Espace client : réservations, paiements, avis, devis. Accessible à tout utilisateur connecté. */
@Controller()
export class ClientController {
  constructor(
    private prisma: PrismaService,
    private market: MarketService,
    private payments: PaymentsService,
  ) {}

  private async validateRental(me: User, input: z.infer<typeof rentalSchema>) {
    const { start, end } = this.market.checkPeriod(input.startDate, input.endDate);
    const product = await this.prisma.product.findFirst({
      where: { id: input.productId, status: 'ACTIVE', shop: { owner: { banned: false } } },
      include: { shop: true },
    });
    if (!product) throw new NotFoundException('Annonce introuvable');
    if (product.shop.ownerId === me.id) throw new BadRequestException('Vous ne pouvez pas louer votre propre matériel');
    if ((input.delivery || input.installation) && !product.deliveryAvailable) {
      throw new BadRequestException("Ce loueur ne propose pas la livraison ni l'installation");
    }
    if ((input.delivery || input.installation) && input.address.length < 5) {
      throw new BadRequestException('Adresse de livraison requise');
    }
    if (input.quantity > product.stock) throw new BadRequestException(`Stock maximum : ${product.stock}`);
    return { product, start, end };
  }

  // ---------- Réservations ----------

  @Post('bookings')
  async book(@Me() me: User, @Body() body: unknown) {
    const input = parse(rentalSchema, body);
    const { product, start, end } = await this.validateRental(me, input);
    const free = await this.market.available(this.prisma, product.id, start, end);
    if (free < input.quantity) throw new ConflictException(`Stock insuffisant sur ces dates (disponible : ${free})`);
    // Prix toujours calculé côté serveur, jamais reçu du client.
    const totalCents = computeTotal(product, rentalDays(start, end), input.quantity, input.delivery, input.installation);
    return this.prisma.booking.create({
      data: {
        productId: product.id,
        clientId: me.id,
        startDate: start,
        endDate: end,
        quantity: input.quantity,
        delivery: input.delivery,
        installation: input.installation,
        address: input.address,
        totalCents,
      },
    });
  }

  @Get('bookings')
  myBookings(@Me() me: User) {
    return this.prisma.booking.findMany({
      where: { clientId: me.id },
      orderBy: { createdAt: 'desc' },
      include: {
        review: true,
        product: {
          select: { id: true, title: true, imageUrl: true, shop: { select: { name: true, ownerId: true } } },
        },
      },
    });
  }

  private async ownBooking(me: User, id: string) {
    const b = await this.prisma.booking.findUnique({
      where: { id },
      include: { product: { include: { shop: true } }, review: true },
    });
    if (!b || b.clientId !== me.id) throw new NotFoundException('Réservation introuvable');
    return b;
  }

  @Post('bookings/:id/cancel')
  async cancel(@Me() me: User, @Param('id') id: string) {
    const b = await this.ownBooking(me, id);
    if (!['PENDING', 'ACCEPTED'].includes(b.status)) {
      throw new BadRequestException('Cette réservation ne peut plus être annulée');
    }
    return this.prisma.booking.update({ where: { id }, data: { status: 'CANCELLED' } });
  }

  @Post('bookings/:id/pay')
  async pay(@Me() me: User, @Param('id') id: string) {
    const b = await this.ownBooking(me, id);
    if (b.status !== 'ACCEPTED') throw new BadRequestException('Réservation non acceptée par le loueur');
    return this.payments.checkout(b);
  }

  @Post('bookings/:id/review')
  async review(@Me() me: User, @Param('id') id: string, @Body() body: unknown) {
    const { rating, comment } = parse(
      z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(3).max(2000) }),
      body,
    );
    const b = await this.ownBooking(me, id);
    if (b.status !== 'COMPLETED') throw new BadRequestException('Avis possible uniquement après la prestation');
    if (b.review) throw new ConflictException('Vous avez déjà laissé un avis');
    return this.prisma.review.create({
      data: { bookingId: b.id, productId: b.productId, clientId: me.id, rating, comment },
    });
  }

  // ---------- Devis ----------

  @Post('quotes')
  async requestQuote(@Me() me: User, @Body() body: unknown) {
    const input = parse(rentalSchema.extend({ message: z.string().trim().min(5).max(2000) }), body);
    const { product, start, end } = await this.validateRental(me, input);
    return this.prisma.quote.create({
      data: {
        productId: product.id,
        clientId: me.id,
        startDate: start,
        endDate: end,
        quantity: input.quantity,
        delivery: input.delivery,
        installation: input.installation,
        address: input.address,
        message: input.message,
      },
    });
  }

  @Get('quotes')
  myQuotes(@Me() me: User) {
    return this.prisma.quote.findMany({
      where: { clientId: me.id },
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { id: true, title: true, shop: { select: { name: true } } } } },
    });
  }

  @Post('quotes/:id/accept')
  async acceptQuote(@Me() me: User, @Param('id') id: string) {
    return this.market.serial(async (tx) => {
      const q = await tx.quote.findUnique({ where: { id } });
      if (!q || q.clientId !== me.id) throw new NotFoundException('Devis introuvable');
      if (q.status !== 'PROPOSED' || q.priceCents == null) throw new BadRequestException("Ce devis n'est pas en attente de réponse");
      await this.market.assertAvailable(tx, q.productId, q.startDate, q.endDate, q.quantity);
      await tx.quote.update({ where: { id }, data: { status: 'ACCEPTED' } });
      return tx.booking.create({
        data: {
          productId: q.productId,
          clientId: me.id,
          startDate: q.startDate,
          endDate: q.endDate,
          quantity: q.quantity,
          delivery: q.delivery,
          installation: q.installation,
          address: q.address,
          totalCents: q.priceCents,
          status: 'ACCEPTED',
          quoteId: q.id,
          ...(await this.market.snapshot(tx, q.priceCents)),
        },
      });
    });
  }

  @Post('quotes/:id/decline')
  async declineQuote(@Me() me: User, @Param('id') id: string) {
    const q = await this.prisma.quote.findUnique({ where: { id } });
    if (!q || q.clientId !== me.id) throw new ForbiddenException();
    if (!['REQUESTED', 'PROPOSED'].includes(q.status)) throw new BadRequestException('Devis déjà traité');
    return this.prisma.quote.update({ where: { id }, data: { status: 'DECLINED' } });
  }
}

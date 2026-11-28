import {
  BadRequestException,
  Controller,
  Headers,
  Injectable,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Booking, Shop } from '@prisma/client';
import type { Request } from 'express';
import Stripe from 'stripe';
import { Public } from './common';
import { PrismaService } from './prisma.service';

const WEB_URL = () => process.env.WEB_URL ?? 'http://localhost:3000';

/**
 * Stripe Connect (comptes Express + Checkout avec application_fee).
 * Sans STRIPE_SECRET_KEY, l'API passe en « paiement simulé » : la réservation est marquée payée directement.
 */
@Injectable()
export class PaymentsService {
  readonly stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

  constructor(private prisma: PrismaService) {}

  get simulated() {
    return !this.stripe;
  }

  async onboard(shop: Shop) {
    if (!this.stripe) return { url: `${WEB_URL()}/loueur?stripe=simule`, simulated: true };
    let accountId = shop.stripeAccountId;
    if (!accountId) {
      const account = await this.stripe.accounts.create({
        type: 'express',
        country: 'FR',
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      });
      accountId = account.id;
      await this.prisma.shop.update({ where: { id: shop.id }, data: { stripeAccountId: accountId } });
    }
    const link = await this.stripe.accountLinks.create({
      account: accountId,
      type: 'account_onboarding',
      refresh_url: `${WEB_URL()}/loueur?stripe=refresh`,
      return_url: `${WEB_URL()}/loueur?stripe=retour`,
    });
    return { url: link.url, simulated: false };
  }

  async refreshStatus(shop: Shop) {
    if (!this.stripe) return { onboarded: true, simulated: true };
    if (!shop.stripeAccountId) return { onboarded: false, simulated: false };
    const account = await this.stripe.accounts.retrieve(shop.stripeAccountId);
    const onboarded = !!account.charges_enabled;
    await this.prisma.shop.update({ where: { id: shop.id }, data: { stripeOnboarded: onboarded } });
    return { onboarded, simulated: false };
  }

  async checkout(booking: Booking & { product: { title: string; shop: Shop } }) {
    if (!this.stripe) {
      await this.prisma.booking.update({ where: { id: booking.id }, data: { status: 'PAID' } });
      return { url: `${WEB_URL()}/compte?paiement=ok`, simulated: true };
    }
    const shop = booking.product.shop;
    if (!shop.stripeAccountId || !shop.stripeOnboarded) {
      throw new BadRequestException("Ce loueur n'a pas encore activé les paiements en ligne");
    }
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: booking.totalCents,
            product_data: { name: `Location : ${booking.product.title}` },
          },
        },
      ],
      payment_intent_data: {
        application_fee_amount: booking.commissionCents ?? 0,
        transfer_data: { destination: shop.stripeAccountId },
      },
      metadata: { bookingId: booking.id },
      success_url: `${WEB_URL()}/compte?paiement=ok`,
      cancel_url: `${WEB_URL()}/compte?paiement=annule`,
    });
    await this.prisma.booking.update({
      where: { id: booking.id },
      data: { stripeSessionId: session.id },
    });
    return { url: session.url!, simulated: false };
  }
}

@Controller('payments')
export class PaymentsController {
  constructor(
    private payments: PaymentsService,
    private prisma: PrismaService,
  ) {}

  /** Seul le webhook signé marque une réservation comme payée en mode Stripe. */
  @Public()
  @Post('webhook')
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') sig: string) {
    const stripe = this.payments.stripe;
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripe || !secret || !req.rawBody) throw new BadRequestException('Webhook non configuré');
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.rawBody, sig, secret);
    } catch {
      throw new BadRequestException('Signature invalide');
    }
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const bookingId = session.metadata?.bookingId;
      if (bookingId && session.payment_status === 'paid') {
        await this.prisma.booking.updateMany({
          where: { id: bookingId, status: 'ACCEPTED' },
          data: { status: 'PAID', stripeSessionId: session.id },
        });
      }
    }
    return { received: true };
  }
}

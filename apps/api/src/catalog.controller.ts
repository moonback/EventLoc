import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { Public, day, parse } from './common';
import { MarketService } from './market.service';
import { PrismaService } from './prisma.service';
import { computeTotal, rentalDays, toDate } from './pricing';

const searchSchema = z.object({
  q: z.string().max(100).optional(),
  category: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  sort: z.enum(['recent', 'price_asc', 'price_desc']).optional(),
});

const visible = { status: 'ACTIVE', shop: { owner: { banned: false } } } satisfies Prisma.ProductWhereInput;

function withRating<T extends { reviews: { rating: number }[] }>(p: T) {
  const { reviews, ...rest } = p;
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  return { ...rest, rating: avg, reviewCount: reviews.length };
}

@Public()
@Controller()
export class CatalogController {
  constructor(
    private prisma: PrismaService,
    private market: MarketService,
  ) {}

  @Get('health')
  health() {
    return { ok: true };
  }

  @Get('categories')
  categories() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: { where: visible } } } },
    });
  }

  @Get('products')
  async search(@Query() query: unknown) {
    const { q, category, city, sort } = parse(searchSchema, query);
    const products = await this.prisma.product.findMany({
      where: {
        ...visible,
        ...(q && {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        }),
        ...(category && { category: { slug: category } }),
        ...(city && { city: { contains: city, mode: 'insensitive' } }),
      },
      orderBy:
        sort === 'price_asc'
          ? { pricePerDayCents: 'asc' }
          : sort === 'price_desc'
            ? { pricePerDayCents: 'desc' }
            : { createdAt: 'desc' },
      // shortcut: 60 résultats sans pagination ; ajouter cursor/skip quand le catalogue grossit.
      take: 60,
      include: {
        category: true,
        shop: { select: { id: true, name: true, city: true } },
        reviews: { select: { rating: true } },
      },
    });
    return products.map(withRating);
  }

  @Get('products/:id')
  async product(@Param('id') id: string) {
    const p = await this.prisma.product.findFirst({
      where: { id, ...visible },
      include: {
        category: true,
        shop: { select: { id: true, name: true, city: true, description: true, ownerId: true } },
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: { client: { select: { name: true } } },
        },
      },
    });
    if (!p) throw new NotFoundException('Annonce introuvable');
    return { ...withRating(p), reviews: p.reviews };
  }

  @Get('products/:id/availability')
  async availability(@Param('id') id: string, @Query() query: unknown) {
    const { start, end, quantity, delivery, installation } = parse(
      z.object({
        start: day,
        end: day,
        quantity: z.coerce.number().int().min(1).default(1),
        delivery: z.enum(['true', 'false']).default('false'),
        installation: z.enum(['true', 'false']).default('false'),
      }),
      query,
    );
    const product = await this.prisma.product.findFirst({ where: { id, ...visible } });
    if (!product) throw new NotFoundException('Annonce introuvable');
    const s = toDate(start);
    const e = toDate(end);
    if (e < s) return { available: 0, days: 0, totalCents: 0 };
    const days = rentalDays(s, e);
    return {
      available: await this.market.available(this.prisma, id, s, e),
      days,
      totalCents: computeTotal(product, days, quantity, delivery === 'true', installation === 'true'),
    };
  }

  @Get('shops/:id')
  async shop(@Param('id') id: string) {
    const shop = await this.prisma.shop.findFirst({
      where: { id, owner: { banned: false } },
      include: {
        products: {
          where: { status: 'ACTIVE' },
          include: { category: true, reviews: { select: { rating: true } } },
        },
      },
    });
    if (!shop) throw new NotFoundException('Boutique introuvable');
    return { ...shop, stripeAccountId: undefined, products: shop.products.map(withRating) };
  }
}

import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { HOLDING_STATUSES, availableQuantity, commissionCents, toDate } from './pricing';

type Tx = Prisma.TransactionClient;

/** Règles métier partagées : stock, commission, transactions sérialisables. */
@Injectable()
export class MarketService {
  constructor(private prisma: PrismaService) {}

  async commissionPercent(tx: Tx | PrismaService = this.prisma): Promise<number> {
    const s = await tx.setting.findUnique({ where: { key: 'commissionPercent' } });
    return s ? Number(s.value) : 15;
  }

  async available(tx: Tx | PrismaService, productId: string, start: Date, end: Date) {
    const product = await tx.product.findUniqueOrThrow({ where: { id: productId } });
    const held = await tx.booking.findMany({
      where: {
        productId,
        status: { in: [...HOLDING_STATUSES] },
        startDate: { lte: end },
        endDate: { gte: start },
      },
      select: { startDate: true, endDate: true, quantity: true },
    });
    return availableQuantity(product.stock, held, start, end);
  }

  async assertAvailable(tx: Tx, productId: string, start: Date, end: Date, quantity: number) {
    const free = await this.available(tx, productId, start, end);
    if (free < quantity) {
      throw new ConflictException(`Stock insuffisant sur ces dates (disponible : ${free})`);
    }
  }

  async snapshot(tx: Tx, totalCents: number) {
    const commissionPercent = await this.commissionPercent(tx);
    return { commissionPercent, commissionCents: commissionCents(totalCents, commissionPercent) };
  }

  /** Transaction sérialisable : deux acceptations concurrentes ne peuvent pas surbooker le stock. */
  async serial<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') {
        throw new ConflictException('Opération concurrente, veuillez réessayer');
      }
      throw e;
    }
  }

  checkPeriod(startDate: string, endDate: string) {
    const start = toDate(startDate);
    const end = toDate(endDate);
    const today = toDate(new Date().toISOString().slice(0, 10));
    if (start < today) throw new BadRequestException('La date de début est passée');
    if (end < start) throw new BadRequestException('La date de fin précède la date de début');
    return { start, end };
  }
}

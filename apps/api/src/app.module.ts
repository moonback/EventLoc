import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller';
import { AuthController } from './auth.controller';
import { CatalogController } from './catalog.controller';
import { ClientController } from './client.controller';
import { AuthGuard } from './common';
import { MarketService } from './market.service';
import { MessagesController } from './messages.controller';
import { PaymentsController, PaymentsService } from './payments';
import { PrismaService } from './prisma.service';
import { RenterController } from './renter.controller';
import { UploadController } from './upload';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET manquant (voir apps/api/.env.example)');

@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '7d' } })],
  controllers: [
    AuthController,
    CatalogController,
    ClientController,
    RenterController,
    MessagesController,
    AdminController,
    PaymentsController,
    UploadController,
  ],
  providers: [PrismaService, MarketService, PaymentsService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}

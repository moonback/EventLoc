import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { Me, parse } from './common';
import { PrismaService } from './prisma.service';

@Controller('messages')
export class MessagesController {
  constructor(private prisma: PrismaService) {}

  @Get('threads')
  async threads(@Me() me: User) {
    // shortcut: regroupe les 500 derniers messages en mémoire ; passer à une requête SQL groupée si le volume grandit.
    const messages = await this.prisma.message.findMany({
      where: { OR: [{ senderId: me.id }, { receiverId: me.id }] },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: { sender: { select: { id: true, name: true } }, receiver: { select: { id: true, name: true } } },
    });
    const threads = new Map<string, { user: { id: string; name: string }; last: string; at: Date }>();
    for (const m of messages) {
      const other = m.senderId === me.id ? m.receiver : m.sender;
      if (!threads.has(other.id)) threads.set(other.id, { user: other, last: m.body, at: m.createdAt });
    }
    return [...threads.values()];
  }

  @Get(':userId')
  async conversation(@Me() me: User, @Param('userId') userId: string) {
    const other = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
    if (!other) throw new NotFoundException('Utilisateur introuvable');
    const messages = await this.prisma.message.findMany({
      where: {
        OR: [
          { senderId: me.id, receiverId: userId },
          { senderId: userId, receiverId: me.id },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });
    return { user: other, messages };
  }

  @Post()
  async send(@Me() me: User, @Body() body: unknown) {
    const { to, body: text } = parse(z.object({ to: z.string(), body: z.string().trim().min(1).max(5000) }), body);
    if (to === me.id) throw new BadRequestException('Destinataire invalide');
    const recipient = await this.prisma.user.findUnique({ where: { id: to } });
    if (!recipient || recipient.banned) throw new NotFoundException('Destinataire introuvable');
    return this.prisma.message.create({ data: { senderId: me.id, receiverId: to, body: text } });
  }
}

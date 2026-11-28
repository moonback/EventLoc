import { BadRequestException, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { User } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Me, Roles } from './common';
import { MAX_IMAGE_BYTES, detectImage } from './image';

export const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
export const useSupabaseStorage = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Photos d'annonces : Supabase Storage (bucket public) si SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définis,
 * sinon dossier local apps/api/uploads servi par l'API (développement uniquement).
 */
@Roles('RENTER')
@Controller('renter/uploads')
export class UploadController {
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  async upload(@Me() me: User, @UploadedFile() file?: { buffer: Buffer }) {
    if (!file) throw new BadRequestException('Aucun fichier reçu (champ « file »)');
    const type = detectImage(file.buffer);
    if (!type) throw new BadRequestException('Formats acceptés : JPEG, PNG ou WebP');
    const key = `products/${me.id}/${randomUUID()}.${type.ext}`;

    if (useSupabaseStorage()) {
      const base = process.env.SUPABASE_URL!.replace(/\/$/, '');
      const bucket = process.env.SUPABASE_BUCKET ?? 'eventloc';
      const res = await fetch(`${base}/storage/v1/object/${bucket}/${key}`, {
        method: 'POST',
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
          'content-type': type.mime,
          'cache-control': '31536000',
        },
        body: new Uint8Array(file.buffer),
      });
      if (!res.ok) throw new BadRequestException(`Échec de l'envoi vers Supabase Storage (${res.status})`);
      return { url: `${base}/storage/v1/object/public/${bucket}/${key}` };
    }

    const dest = path.join(LOCAL_UPLOAD_DIR, key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, file.buffer);
    const apiUrl = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
    return { url: `${apiUrl}/uploads/${key}` };
  }
}

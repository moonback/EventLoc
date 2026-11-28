import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
try {
  process.loadEnvFile(); // .env local ; en production, les variables viennent de l'hébergeur
} catch {}

async function bootstrap() {
  // Import après chargement du .env : app.module lit JWT_SECRET à l'import.
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('./app.module');
  const { LOCAL_UPLOAD_DIR, useSupabaseStorage } = await import('./upload');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:3000' });
  if (!useSupabaseStorage()) {
    // Mode local sans Supabase : sert les photos envoyées (déjà validées comme images).
    app.useStaticAssets(LOCAL_UPLOAD_DIR, {
      prefix: '/uploads/',
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    });
  }
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`API EventLoc : http://localhost:${port}`);
}
bootstrap();

import 'reflect-metadata';
try {
  process.loadEnvFile(); // .env local ; en production, les variables viennent de l'hébergeur
} catch {}

async function bootstrap() {
  // Import après chargement du .env : app.module lit JWT_SECRET à l'import.
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:3000' });
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`API EventLoc : http://localhost:${port}`);
}
bootstrap();

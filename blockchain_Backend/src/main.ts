import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Habilitar validación global de DTOs con class-validator.
  // whitelist: true → elimina campos no declarados en los DTOs (seguridad).
  // forbidNonWhitelisted: true → lanza error si llegan campos inesperados.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Habilitar CORS para el frontend (Vercel y Localhost)
  app.enableCors({
    origin: [
      'https://gad-canar.vercel.app',
      'http://localhost:5173',
      'http://localhost:3000'
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 Backend GAD Cañar corriendo en: http://localhost:${port}`);
}
void bootstrap();

import { Module } from '@nestjs/common';
import { HashingService } from './hashing.service';

/**
 * HashingModule — Módulo de Hashing Criptográfico.
 *
 * Este módulo es intencionalmente simple. No necesita dependencias
 * externas porque usa el módulo `crypto` nativo de Node.js.
 *
 * ¿Por qué un módulo separado para algo tan simple?
 * - Permite inyectar un mock del HashingService en tests.
 * - Si en el futuro se necesita otro algoritmo (SHA-3, BLAKE3),
 *   el cambio está aislado en este módulo.
 * - Respeta el principio de Single Responsibility.
 */
@Module({
  providers: [HashingService],
  exports: [HashingService],
})
export class HashingModule {}

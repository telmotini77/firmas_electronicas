import { Module } from '@nestjs/common';
import { HashingService } from './hashing.service';

/**
 * HashingModule — Módulo de Hashing Criptográfico.
 *
 * Intencionalmente simple: usa el módulo `crypto` nativo de Node.js.
 * Sin dependencias externas.
 *
 * ¿Por qué un módulo separado?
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

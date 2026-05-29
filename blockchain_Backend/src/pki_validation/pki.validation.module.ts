import { Module } from '@nestjs/common';
import { PkiValidationService } from './pki.validation.service';

/**
 * PkiValidationModule — Módulo de Infraestructura de Clave Pública.
 *
 * Encapsula toda la lógica de validación criptográfica de firmas
 * electrónicas. Exporta el servicio para que otros módulos
 * (principalmente SignatureVerificationModule) puedan inyectarlo.
 */
@Module({
  providers: [PkiValidationService],
  exports: [PkiValidationService],
})
export class PkiValidationModule {}

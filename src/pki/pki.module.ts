import { Module } from '@nestjs/common';
import { PkiValidationService } from './pki-validation.service';

/**
 * PkiModule — Módulo de Infraestructura de Clave Pública.
 *
 * Encapsula toda la lógica de validación criptográfica de firmas
 * electrónicas. Exporta el servicio para que otros módulos
 * (principalmente DocumentModule) puedan inyectarlo.
 *
 * En producción, este módulo también registraría:
 * - Los certificados raíz de las CAs ecuatorianas como providers.
 * - Un HttpModule para consultar CRL/OCSP de las CAs.
 * - Configuración de las librerías criptográficas (node-forge, etc.).
 */
@Module({
  providers: [PkiValidationService],
  exports: [PkiValidationService],
})
export class PkiModule {}

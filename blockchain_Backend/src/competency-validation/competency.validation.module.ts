import { Module } from '@nestjs/common';
import { CompetencyValidationService } from './competency.validation.service';

/**
 * CompetencyValidationModule — Módulo de Validación de Competencia Profesional.
 *
 * En producción, este módulo importaría HttpModule para hacer llamadas
 * reales a la API de SENECYT/DINARP, y registraría configuración como
 * URLs de endpoints y credenciales de acceso.
 */
@Module({
  providers: [CompetencyValidationService],
  exports: [CompetencyValidationService],
})
export class CompetencyValidationModule {}

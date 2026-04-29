import { Module } from '@nestjs/common';
import { LegalGovernanceGuard } from './legal-governance.guard';

/**
 * LegalGovernanceModule
 *
 * Módulo dedicado a la gobernanza legal dinámica del sistema.
 *
 * ¿Por qué un módulo separado y no meter el Guard en el DocumentModule?
 *
 * Porque la gobernanza legal es una PREOCUPACIÓN TRANSVERSAL (cross-cutting
 * concern). Afecta a múltiples módulos, no solo a documentos. En el futuro,
 * otros módulos (ej: ConsultaModule, ReporteModule) también necesitarán
 * verificar que el usuario aceptó los T&C vigentes.
 *
 * Al tenerlo en su propio módulo:
 * - Cualquier módulo puede importar LegalGovernanceModule y usar el Guard.
 * - Se puede testear de forma aislada (unit testing del Guard sin
 *   cargar todo el DocumentModule).
 * - Se respeta el Single Responsibility Principle.
 */
@Module({
  providers: [LegalGovernanceGuard],
  exports: [LegalGovernanceGuard],  // Lo exportamos para que otros módulos lo usen
})
export class LegalGovernanceModule {}

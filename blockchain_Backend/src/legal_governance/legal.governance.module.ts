import { Module } from '@nestjs/common';
import { LegalGovernanceGuard } from './legal.governance.guard';

/**
 * LegalGovernanceModule — Gobernanza Legal Dinámica.
 *
 * Módulo transversal (cross-cutting concern): afecta múltiples módulos.
 * Al tenerlo separado, cualquier módulo puede importarlo y usar el Guard
 * sin acoplar la lógica de gobernanza a un dominio específico.
 */
@Module({
  providers: [LegalGovernanceGuard],
  exports: [LegalGovernanceGuard],
})
export class LegalGovernanceModule {}

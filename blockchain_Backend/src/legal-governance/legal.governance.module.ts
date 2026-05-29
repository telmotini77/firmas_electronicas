import { Module } from '@nestjs/common';
import { LegalGovernanceGuard } from './legal.governance.guard';
import { TermsService } from './terms.service';
import { TermsController } from './terms.controller';
import { DatabaseModule } from '../database/database.module';

/**
 * LegalGovernanceModule — Gobernanza Legal Dinámica.
 *
 * Gestiona la aceptación de Términos y Condiciones (T&C) y provee el Guard
 * para bloquear acciones de usuarios que no hayan aceptado la versión vigente.
 */
@Module({
  imports: [DatabaseModule],
  controllers: [TermsController],
  providers: [TermsService, LegalGovernanceGuard],
  exports: [TermsService, LegalGovernanceGuard],
})
export class LegalGovernanceModule {}

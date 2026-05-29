import { Module } from '@nestjs/common';
import { SignatureVerificationController } from './signature.verification.controller';
import { SignatureVerificationService } from './signature.verification.service';
import { PkiValidationModule } from '../pki-validation/pki.validation.module';
import { CompetencyValidationModule } from '../competency-validation/competency.validation.module';
import { HashingModule } from '../hashing/hashing.module';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { LegalGovernanceModule } from '../legal-governance/legal.governance.module';

/**
 * SignatureVerificationModule — Módulo principal del pipeline de verificación.
 *
 * Orquesta todos los módulos especializados:
 * - PkiValidationModule      → Validación criptográfica de firmas en PDF
 * - CompetencyValidationModule → Verificación de títulos profesionales (SENECYT)
 * - HashingModule             → Generación de hashes SHA-256
 * - BlockchainModule          → Cola BullMQ + Smart Contract
 * - LegalGovernanceModule     → Guard de Términos y Condiciones
 *
 * También importa PrismaService para la persistencia de verificaciones.
 */
@Module({
  imports: [
    PkiValidationModule,
    CompetencyValidationModule,
    HashingModule,
    BlockchainModule,
    LegalGovernanceModule,
  ],
  controllers: [SignatureVerificationController],
  providers: [SignatureVerificationService],
  exports: [SignatureVerificationService],
})
export class SignatureVerificationModule {}

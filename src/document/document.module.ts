import { Module } from '@nestjs/common';
import { DocumentController } from './document.controller';
import { DocumentValidationService } from './document.service';
import { PkiModule } from '../pki/pki.module';
import { CompetencyModule } from '../competency/competency.module';
import { HashingModule } from '../hashing/hashing.module';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { LegalGovernanceModule } from '../legal-governance/legal-governance.module';

/**
 * DocumentModule — Módulo de Documentos (el módulo principal).
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  GRAFO DE DEPENDENCIAS DEL MÓDULO                                 │
 * │                                                                    │
 * │              ┌─────────────────────┐                              │
 * │              │  DocumentModule     │                              │
 * │              │  ┌───────────────┐  │                              │
 * │              │  │  Controller   │  │                              │
 * │              │  │  Service      │  │                              │
 * │              │  └───────────────┘  │                              │
 * │              └──────────┬──────────┘                              │
 * │                         │ imports                                  │
 * │         ┌───────┬───────┼───────┬──────────┐                      │
 * │         ▼       ▼       ▼       ▼          ▼                      │
 * │     ┌──────┐ ┌──────┐ ┌────┐ ┌──────┐ ┌─────────┐              │
 * │     │ PKI  │ │Comp. │ │Hash│ │Block.│ │  Legal  │              │
 * │     │Module│ │Module│ │Mod.│ │Module│ │Governan.│              │
 * │     └──────┘ └──────┘ └────┘ └──────┘ └─────────┘              │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿POR QUÉ IMPORTS Y NO SOLO PROVIDERS?
 *
 * En NestJS hay una diferencia clave:
 *
 * - providers: Registra servicios DENTRO de este módulo.
 *   Solo son visibles dentro del módulo.
 *
 * - imports: Importa OTROS módulos completos.
 *   Esto da acceso a los servicios que esos módulos EXPORTAN.
 *
 * Si pusiéramos PkiValidationService en providers de DocumentModule
 * (en vez de importar PkiModule), NestJS crearía una NUEVA instancia
 * del servicio, no usaría la misma que usa el resto de la app.
 * Esto rompería el patrón Singleton que NestJS usa por defecto.
 *
 * Al importar PkiModule, obtenemos la MISMA instancia de
 * PkiValidationService que PkiModule registró. Singleton correcto.
 *
 * ¿QUÉ ES EL PATRÓN MODULE-BASED ENCAPSULATION?
 *
 * NestJS se inspira en Angular: cada módulo es una "burbuja" que
 * decide qué expone (exports) y qué consume (imports).
 *
 * Beneficios:
 * 1. Cambiar la implementación de PKI no afecta a DocumentModule.
 * 2. Se puede testear DocumentModule mockeando los módulos importados.
 * 3. Se puede desplegar módulos en microservicios separados.
 */
@Module({
  imports: [
    PkiModule,                // → PkiValidationService
    CompetencyModule,         // → CompetencyValidationService
    HashingModule,            // → HashingService
    BlockchainModule,         // → BlockchainQueueProducer
    LegalGovernanceModule,    // → LegalGovernanceGuard
  ],
  controllers: [DocumentController],
  providers: [DocumentValidationService],
})
export class DocumentModule {}

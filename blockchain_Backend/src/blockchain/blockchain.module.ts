import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { BlockchainService } from './blockchain.service';
import { BlockchainQueueProducer } from './blockchain.queue.producer';
import { BlockchainQueueProcessor } from './blockchain.queue.processor';

/**
 * BlockchainModule — Módulo de Integración con Blockchain.
 *
 * Registra TRES componentes clave:
 * 1. BlockchainService:        Lógica de interacción con el Smart Contract.
 * 2. BlockchainQueueProducer:  Encola jobs (lado del Controller/Service).
 * 3. BlockchainQueueProcessor: Procesa jobs (lado del Worker).
 *
 * Y una cola BullMQ:
 * - Nombre: 'blockchain-registration'
 * - Backend: Redis (configurado globalmente en AppModule con BullModule.forRootAsync).
 *
 * EXPORTA: BlockchainQueueProducer
 * - SignatureVerificationModule lo necesita para encolar jobs.
 * - BlockchainService y el Processor son INTERNOS a este módulo.
 */
@Module({
  imports: [
    BullModule.registerQueue({
      name: 'blockchain-registration',
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
  ],
  providers: [
    BlockchainService,
    BlockchainQueueProducer,
    BlockchainQueueProcessor,
  ],
  exports: [BlockchainQueueProducer],
})
export class BlockchainModule {}

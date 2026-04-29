import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { BlockchainService } from './blockchain.service';
import { BlockchainQueueProducer } from './blockchain-queue.producer';
import { BlockchainQueueProcessor } from './blockchain-queue.processor';

/**
 * BlockchainModule — Módulo de Integración con Blockchain.
 *
 * Este módulo registra TRES componentes clave:
 *
 * 1. BlockchainService: La lógica de interacción con el Smart Contract.
 * 2. BlockchainQueueProducer: Encola jobs (lado del Controller/Service).
 * 3. BlockchainQueueProcessor: Procesa jobs (lado del Worker).
 *
 * Y una cola BullMQ:
 * - Nombre: 'blockchain-registration'
 * - Backend: Redis (configurado en el módulo raíz de la app).
 *
 * ¿POR QUÉ BullModule.registerQueue() AQUÍ?
 *
 * BullModule.registerQueue() crea una cola de Redis con ese nombre.
 * Tanto el Producer como el Processor necesitan acceso a la misma cola,
 * por eso se registra a nivel del módulo que contiene ambos.
 *
 * La configuración de conexión a Redis se hace con BullModule.forRoot()
 * en el AppModule (módulo raíz), no aquí. Esto sigue el patrón de
 * "configuración centralizada, uso distribuido" de NestJS.
 *
 * EXPORTA: BlockchainQueueProducer
 * - El DocumentModule necesita inyectar el Producer para encolar jobs.
 * - El BlockchainService y el Processor son INTERNOS; nadie fuera
 *   de este módulo necesita acceder a ellos directamente.
 */
@Module({
  imports: [
    BullModule.registerQueue({
      name: 'blockchain-registration',
      // Opciones específicas de esta cola (override del forRoot):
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

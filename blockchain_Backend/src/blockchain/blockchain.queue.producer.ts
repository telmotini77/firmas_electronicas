import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

/**
 * BlockchainQueueProducer — Encola jobs de registro de hashes en blockchain.
 *
 * Usa @nestjs/bullmq (la versión moderna y nativa en TypeScript de BullMQ).
 * La conexión a Redis está centralizada en AppModule via BullModule.forRootAsync.
 */
@Injectable()
export class BlockchainQueueProducer {
  private readonly logger = new Logger(BlockchainQueueProducer.name);

  constructor(
    @InjectQueue('blockchain-registration')
    private readonly blockchainQueue: Queue,
  ) {}

  /**
   * enqueueHashRegistration — Agrega un job a la cola de blockchain.
   *
   * @param tramiteId   - ID del trámite (se usa como parte del jobId único).
   * @param processHash - Hash compuesto SHA-256 del proceso.
   * @returns El ID del job creado (útil para consultar estado después).
   *
   * CONFIGURACIÓN DE RESILIENCIA:
   * - attempts: 3       → Reintenta hasta 3 veces si falla.
   * - backoff exponential: 2s → 4s → 8s (evita sobrecargar un nodo estresado).
   * - removeOnComplete: true  → Limpia jobs exitosos de Redis.
   * - removeOnFail: false     → Mantiene fallidos para diagnóstico (DLQ).
   * - jobId idempotente       → Evita duplicados del mismo trámite.
   */
  async enqueueHashRegistration(
    tramiteId: string,
    processHash: string,
  ): Promise<string> {
    this.logger.log(
      `Encolando registro blockchain — Trámite: ${tramiteId}, ` +
        `Hash: ${processHash.substring(0, 16)}...`,
    );

    const job = await this.blockchainQueue.add(
      'register-hash',
      {
        tramiteId,
        processHash,
        enqueuedAt: new Date().toISOString(),
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: false,
        // JobId personalizado para idempotencia:
        // si el mismo trámite se intenta encolar dos veces, BullMQ
        // rechaza silenciosamente el segundo.
        jobId: `blockchain-${tramiteId}`,
      },
    );

    this.logger.log(
      `Job encolado exitosamente — JobID: ${job.id}, Trámite: ${tramiteId}`,
    );

    return job.id!.toString();
  }
}

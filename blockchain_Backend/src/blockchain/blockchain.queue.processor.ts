import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BlockchainService } from './blockchain.service';
import { PrismaService } from '../database/prisma.service';
import { DocumentStatus } from '../common/enums';

/**
 * Interfaz del payload que viaja dentro del Job de BullMQ.
 */
interface BlockchainJobData {
  tramiteId: string;
  processHash: string;
  enqueuedAt: string;
}

/**
 * BlockchainQueueProcessor — Procesa jobs de registro en blockchain.
 *
 * Extiende WorkerHost (patrón moderno de @nestjs/bullmq).
 * Es el consumidor de la cola 'blockchain-registration'.
 *
 * ¿Por qué WorkerHost en lugar del decorador @Process() clásico?
 * WorkerHost es el estándar de @nestjs/bullmq (v2+). Provee:
 * - Mejor integración con DI de NestJS.
 * - Soporte nativo para concurrencia configurable.
 * - Type-safety mejorado con genéricos de BullMQ.
 *
 * Si este método lanza una excepción:
 * - BullMQ incrementa attemptsMade.
 * - Si attemptsMade < maxAttempts → reintenta después del backoff exponencial.
 * - Si agota reintentos → el job va a estado "failed" (visible en Bull Board).
 */
@Processor('blockchain-registration', {
  concurrency: 1, // Un job a la vez para evitar colisiones de nonce en la wallet
})
export class BlockchainQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(BlockchainQueueProcessor.name);

  constructor(
    private readonly blockchainService: BlockchainService,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  /**
   * process() — Método requerido por WorkerHost. Maneja todos los jobs de la cola.
   */
  async process(job: Job<BlockchainJobData>): Promise<any> {
    const { tramiteId, processHash, enqueuedAt } = job.data;

    this.logger.log(
      `═══════════════════════════════════════════════════════\n` +
        `  Procesando Job #${job.id}\n` +
        `  Trámite: ${tramiteId}\n` +
        `  Hash: ${processHash.substring(0, 16)}...\n` +
        `  Encolado: ${enqueuedAt}\n` +
        `  Intento: ${job.attemptsMade + 1}/${job.opts.attempts}\n` +
        `═══════════════════════════════════════════════════════`,
    );

    try {
      // ──────────────────────────────────────────────────────
      // PASO 1: Registrar el hash en el Smart Contract.
      // Esta es la operación "cara" que justifica el sistema de colas.
      // ──────────────────────────────────────────────────────
      const result = await this.blockchainService.registerHash(
        processHash,
        tramiteId,
      );

      // ──────────────────────────────────────────────────────
      // PASO 2: Actualizar estado en base de datos (Prisma).
      // actualiza a ON_BLOCKCHAIN y guarda hashes/bloque
      // ──────────────────────────────────────────────────────
      const updatedRecord = await this.prisma.signatureVerification.update({
        where: { processHash },
        data: {
          status: DocumentStatus.ON_BLOCKCHAIN,
          blockchainTxHash: result.transactionHash,
          blockNumber: result.blockNumber,
          blockTimestamp: result.blockTimestamp,
        },
      });

      // Registrar log de auditoría
      await this.prisma.verificationLog.create({
        data: {
          verificationId: updatedRecord.id,
          stage: 'BLOCKCHAIN_REGISTRATION',
          status: 'SUCCESS',
          message: `Registrado en smart contract de forma asíncrona. Bloque: #${result.blockNumber}`,
          metadata: {
            txHash: result.transactionHash,
            blockNumber: result.blockNumber,
            blockTimestamp: result.blockTimestamp.toISOString(),
          },
        },
      });
      // ──────────────────────────────────────────────────────

      const processedAt = new Date();
      const totalLatencyMs =
        processedAt.getTime() - new Date(enqueuedAt).getTime();

      this.logger.log(
        `✅ Job #${job.id} completado exitosamente\n` +
          `   Trámite: ${tramiteId}\n` +
          `   TxHash: ${result.transactionHash.substring(0, 18)}...\n` +
          `   Bloque: #${result.blockNumber}\n` +
          `   Latencia total (encolado→confirmado): ${totalLatencyMs}ms`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `❌ Job #${job.id} FALLÓ — Intento ${job.attemptsMade + 1}/${job.opts.attempts}\n` +
          `   Trámite: ${tramiteId}\n` +
          `   Error: ${error instanceof Error ? error.message : 'Desconocido'}`,
      );

      // Si agotó todos los reintentos del job, marcar en DB como fallido
      if (job.attemptsMade + 1 >= (job.opts.attempts || 3)) {
        try {
          const failedRecord = await this.prisma.signatureVerification.update({
            where: { processHash },
            data: {
              status: DocumentStatus.BLOCKCHAIN_FAILED,
            },
          });

          await this.prisma.verificationLog.create({
            data: {
              verificationId: failedRecord.id,
              stage: 'BLOCKCHAIN_REGISTRATION',
              status: 'FAILURE',
              message: `Fallo persistente tras los reintentos: ${error instanceof Error ? error.message : 'Desconocido'}`,
            },
          });
        } catch (dbError) {
          this.logger.error(
            `No se pudo actualizar estado fallido en DB: ${dbError instanceof Error ? dbError.message : 'Desconocido'}`,
          );
        }
      }

      // Re-lanzamos para que BullMQ aplique la lógica de reintentos.
      throw error;
    }
  }
}

import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { BlockchainService } from './blockchain.service';

/**
 * Interfaz del payload que viaja dentro del Job de BullMQ.
 * Definimos el contrato explícitamente para type-safety.
 */
interface BlockchainJobData {
  tramiteId: string;
  pdfHash: string;
  enqueuedAt: string;
}

/**
 * BlockchainQueueProcessor — Worker/Consumidor de la Cola BullMQ.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ ES UN PROCESSOR?                                           │
 * │                                                                    │
 * │  Es el "otro lado" de la cola. Mientras el Producer ENCOLA jobs,  │
 * │  el Processor los DESENCOLA y EJECUTA.                            │
 * │                                                                    │
 * │  Piensa en una panadería:                                         │
 * │  - Producer = El mesero que toma pedidos y pone tickets.           │
 * │  - Redis Queue = La barra donde se acumulan los tickets.           │
 * │  - Processor = El panadero que toma tickets y hornea el pan.      │
 * │  - El cliente se fue con su ticket (202 Accepted) y vuelve        │
 * │    después a recoger su pan (consulta el estado del trámite).     │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿CÓMO FUNCIONA @Processor EN NESTJS?
 *
 * 1. El decorador @Processor('blockchain-registration') le dice a NestJS:
 *    "Esta clase consume jobs de la cola llamada 'blockchain-registration'".
 *
 * 2. El decorador @Process('register-hash') marca el método que maneja
 *    jobs del tipo 'register-hash' (el nombre que usamos en el Producer).
 *
 * 3. BullMQ llama a handleRegistration() automáticamente cada vez que
 *    hay un job pendiente en la cola. No necesitamos hacer polling.
 *
 * 4. Si el método lanza una excepción, BullMQ reintenta según la
 *    configuración (3 intentos con backoff exponencial).
 *
 * ¿POR QUÉ ESTE PROCESSOR NO ES UN CONTROLLER?
 *
 * Porque no está atado a un request HTTP. Corre de forma independiente,
 * como un demonio (daemon) que escucha la cola de Redis.
 * Puede correr en el mismo proceso que el servidor HTTP o en un
 * proceso separado (ideal para producción: escalado horizontal).
 *
 * EN PRODUCCIÓN: ACTUALIZACIÓN DE BASE DE DATOS
 *
 * Después de registrar el hash en blockchain, este processor debería
 * actualizar el registro en la BD (usando un Repository inyectado):
 *
 *   await this.documentRepository.update(tramiteId, {
 *     status: DocumentStatus.VERIFIED_IMMUTABLE,
 *     blockchainTxHash: result.transactionHash,
 *     blockchainConfirmedAt: result.blockTimestamp,
 *   });
 *
 * Por ahora, simulamos esta actualización con un log.
 */
@Processor('blockchain-registration')
export class BlockchainQueueProcessor {
  private readonly logger = new Logger(BlockchainQueueProcessor.name);

  /**
   * Constructor — Inyecta el BlockchainService.
   *
   * El Processor NO llama directamente a ethers.js.
   * Delega al BlockchainService, que encapsula toda la lógica
   * de interacción con el Smart Contract.
   *
   * Esto mantiene el Processor delgado: su única responsabilidad
   * es orquestar el job (extraer datos, llamar servicio, manejar errores).
   */
  constructor(private readonly blockchainService: BlockchainService) {}

  /**
   * handleRegistration — Procesa un job de registro en blockchain.
   *
   * @param job - El objeto Job de BullMQ que contiene:
   *   - job.data: El payload (tramiteId, pdfHash, enqueuedAt)
   *   - job.id: El ID único del job
   *   - job.attemptsMade: Cuántos intentos van (0 en el primero)
   *   - job.opts: La configuración (attempts, backoff, etc.)
   *
   * @returns El resultado del registro (txHash, blockNumber, etc.)
   *
   * Si este método lanza una excepción:
   *   - BullMQ incrementa attemptsMade.
   *   - Si attemptsMade < maxAttempts → reintenta después del backoff.
   *   - Si attemptsMade >= maxAttempts → el job va a estado "failed".
   *   - En producción, los jobs "failed" irían a una Dead Letter Queue.
   */
  @Process('register-hash')
  async handleRegistration(job: Job<BlockchainJobData>) {
    const { tramiteId, pdfHash, enqueuedAt } = job.data;

    this.logger.log(
      `═══════════════════════════════════════════════════════\n` +
      `  Procesando Job #${job.id}\n` +
      `  Trámite: ${tramiteId}\n` +
      `  Hash: ${pdfHash.substring(0, 16)}...\n` +
      `  Encolado: ${enqueuedAt}\n` +
      `  Intento: ${job.attemptsMade + 1}/${job.opts.attempts}\n` +
      `═══════════════════════════════════════════════════════`,
    );

    try {
      // ──────────────────────────────────────────────────────
      // PASO 1: Registrar el hash en el Smart Contract.
      // Esta es la operación "cara" que justifica todo el
      // sistema de colas.
      // ──────────────────────────────────────────────────────
      const result = await this.blockchainService.registerHash(
        pdfHash,
        tramiteId,
      );

      // ──────────────────────────────────────────────────────
      // PASO 2: Actualizar la base de datos.
      //
      // En producción con TypeORM:
      //   await this.documentRepository.update(
      //     { tramiteId },
      //     {
      //       status: DocumentStatus.VERIFIED_IMMUTABLE,
      //       blockchainTxHash: result.transactionHash,
      //       blockNumber: result.blockNumber,
      //       blockchainConfirmedAt: result.blockTimestamp,
      //     },
      //   );
      //
      // MOCK: Solo logueamos
      // ──────────────────────────────────────────────────────
      this.logger.log(
        `✅ Job #${job.id} completado exitosamente\n` +
        `   Trámite: ${tramiteId}\n` +
        `   TxHash: ${result.transactionHash.substring(0, 18)}...\n` +
        `   Bloque: #${result.blockNumber}\n` +
        `   Estado BD: VERIFIED_IMMUTABLE (simulado)`,
      );

      // Calculamos métricas de rendimiento
      const processedAt = new Date();
      const enqueuedDate = new Date(enqueuedAt);
      const totalLatencyMs = processedAt.getTime() - enqueuedDate.getTime();
      this.logger.debug(
        `Latencia total (encolado→confirmado): ${totalLatencyMs}ms`,
      );

      return result;
    } catch (error) {
      // ──────────────────────────────────────────────────────
      // MANEJO DE ERRORES
      //
      // Si el error ocurre aquí, BullMQ decide si reintentar.
      // Logueamos el error con contexto suficiente para diagnosticar.
      //
      // En producción, también actualizaríamos la BD:
      //   if (job.attemptsMade + 1 >= job.opts.attempts) {
      //     await this.documentRepository.update(
      //       { tramiteId },
      //       { status: DocumentStatus.BLOCKCHAIN_FAILED },
      //     );
      //   }
      // ──────────────────────────────────────────────────────
      this.logger.error(
        `❌ Job #${job.id} FALLÓ — Intento ${job.attemptsMade + 1}/${job.opts.attempts}\n` +
        `   Trámite: ${tramiteId}\n` +
        `   Error: ${error instanceof Error ? error.message : 'Desconocido'}`,
      );

      // Re-lanzamos para que BullMQ sepa que el job falló
      // y aplique la lógica de reintentos.
      throw error;
    }
  }
}

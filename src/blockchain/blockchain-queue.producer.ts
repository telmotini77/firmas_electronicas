import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

/**
 * BlockchainQueueProducer — Productor de la Cola BullMQ.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ PROBLEMA RESUELVE?                                         │
 * │                                                                    │
 * │  El registro en blockchain toma 1-30 segundos. Si esperamos       │
 * │  dentro del request HTTP, el usuario se queda mirando un spinner  │
 * │  y podríamos agotar las conexiones del servidor.                  │
 * │                                                                    │
 * │  SOLUCIÓN: Patrón Productor/Consumidor con Redis + BullMQ.       │
 * │                                                                    │
 * │  ┌──────────┐    ┌───────┐    ┌───────────┐    ┌────────────┐    │
 * │  │Controller│───►│Producer│───►│Redis Queue│───►│  Processor │    │
 * │  │ (202)    │    │(encola)│    │(persiste) │    │(blockchain)│    │
 * │  └──────────┘    └───────┘    └───────────┘    └────────────┘    │
 * │       │                                              │            │
 * │       ▼                                              ▼            │
 * │  "Su documento           "Hash registrado, BD actualizada"       │
 * │   está en cola"                                                   │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿POR QUÉ BULLMQ + REDIS?
 *
 * 1. PERSISTENCIA: Si el servidor se cae, los jobs en Redis sobreviven.
 *    Al reiniciar, el worker retoma donde se quedó.
 *
 * 2. REINTENTOS: BullMQ reintenta automáticamente con backoff exponencial.
 *    Si blockchain falla en el intento 1, espera 2s. Si falla en el 2,
 *    espera 4s. En el 3, espera 8s. Después de 3 fallos → DLQ.
 *
 * 3. CONCURRENCIA: Múltiples workers pueden procesar jobs en paralelo.
 *    Si llegan 100 documentos simultáneos, no se saturan.
 *
 * 4. PRIORIDAD: Algunos trámites pueden tener mayor prioridad.
 *    Un trámite urgente puede adelantarse en la cola.
 *
 * 5. OBSERVABILIDAD: BullMQ Dashboard (Bull Board) permite ver
 *    el estado de todos los jobs, cuántos están pendientes, cuántos
 *    fallaron, tiempos promedio, etc.
 *
 * ¿POR QUÉ EL PRODUCTOR ES UN SERVICIO SEPARADO?
 *
 * Para respetar la Inyección de Dependencias de NestJS:
 * - DocumentService inyecta BlockchainQueueProducer (no la Queue directamente).
 * - Esto permite mockear el producer en tests sin necesitar Redis.
 * - El producer encapsula la configuración de prioridad y reintentos.
 */
@Injectable()
export class BlockchainQueueProducer {
  private readonly logger = new Logger(BlockchainQueueProducer.name);

  /**
   * Constructor — Inyección de la cola BullMQ.
   *
   * @InjectQueue('blockchain-registration') es un decorador de NestJS
   * que inyecta la instancia de la cola registrada en el módulo con
   * BullModule.registerQueue({ name: 'blockchain-registration' }).
   *
   * La cola ya está conectada a Redis. No manejamos la conexión aquí.
   */
  constructor(
    @InjectQueue('blockchain-registration')
    private readonly blockchainQueue: Queue,
  ) {}

  /**
   * enqueueHashRegistration — Agrega un job a la cola de blockchain.
   *
   * @param tramiteId - ID del trámite (se usa como identificador del job).
   * @param pdfHash - Hash SHA-256 del PDF a registrar en blockchain.
   *
   * @returns El ID del job creado en BullMQ (útil para consultar estado).
   *
   * CONFIGURACIÓN DEL JOB:
   *
   * - attempts: 3 → Reintenta hasta 3 veces si falla.
   * - backoff: { type: 'exponential', delay: 2000 }
   *   → 1er reintento: espera 2s
   *   → 2do reintento: espera 4s
   *   → 3er reintento: espera 8s
   *   Esto evita sobrecargar un nodo blockchain ya estresado.
   *
   * - removeOnComplete: true → Limpia jobs exitosos de Redis
   *   para no consumir memoria indefinidamente.
   *
   * - removeOnFail: false → Mantiene jobs fallidos para diagnóstico.
   *   En producción, irían a una Dead Letter Queue (DLQ).
   *
   * - priority: 1 → Prioridad normal. Trámites urgentes usarían 0.
   *   Menor número = mayor prioridad.
   */
  async enqueueHashRegistration(
    tramiteId: string,
    pdfHash: string,
  ): Promise<string> {
    this.logger.log(
      `Encolando registro blockchain — Trámite: ${tramiteId}, ` +
      `Hash: ${pdfHash.substring(0, 16)}...`,
    );

    const job = await this.blockchainQueue.add(
      'register-hash',  // Nombre del tipo de job (puede haber varios tipos por cola)
      {
        // Payload del job: SOLO datos no-PII
        tramiteId,
        pdfHash,
        enqueuedAt: new Date().toISOString(),
      },
      {
        // Configuración de resiliencia
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: false,
        priority: 1,

        // JobId personalizado para evitar duplicados.
        // Si se intenta encolar el mismo trámite dos veces,
        // BullMQ rechaza el segundo (idempotencia).
        jobId: `blockchain-${tramiteId}`,
      },
    );

    this.logger.log(
      `Job encolado exitosamente — JobID: ${job.id}, ` +
      `Trámite: ${tramiteId}`,
    );

    return job.id.toString();
  }
}

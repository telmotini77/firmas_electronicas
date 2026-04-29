/**
 * DocumentStatus — Ciclo de vida de un trámite de documento.
 *
 * Cada transición de estado representa un hito verificable:
 *
 *   PENDING_VALIDATION ──► PKI_VALIDATED ──► COMPETENCY_VALIDATED
 *        │                                          │
 *        ▼                                          ▼
 *   VALIDATION_FAILED                    QUEUED_FOR_BLOCKCHAIN
 *                                                   │
 *                                        ┌──────────┴──────────┐
 *                                        ▼                     ▼
 *                              VERIFIED_IMMUTABLE     BLOCKCHAIN_FAILED
 *
 * ¿Por qué un enum y no strings libres?
 * - TypeScript valida en compile-time que solo usemos estados legítimos.
 * - La BD almacena el string exacto del enum, evitando typos.
 * - Facilita crear máquinas de estado (state machines) más adelante.
 */
export enum DocumentStatus {
  /** Documento recibido, pendiente de verificar firma PKI. */
  PENDING_VALIDATION = 'PENDING_VALIDATION',

  /** La firma electrónica del PDF fue verificada correctamente. */
  PKI_VALIDATED = 'PKI_VALIDATED',

  /** El título profesional del firmante fue confirmado por SENECYT/DINARP. */
  COMPETENCY_VALIDATED = 'COMPETENCY_VALIDATED',

  /** El hash fue encolado en BullMQ, esperando el worker de blockchain. */
  QUEUED_FOR_BLOCKCHAIN = 'QUEUED_FOR_BLOCKCHAIN',

  /** El hash fue registrado en el Smart Contract. Estado terminal exitoso. */
  VERIFIED_IMMUTABLE = 'VERIFIED_IMMUTABLE',

  /** La validación PKI o de competencia falló. Estado terminal de error. */
  VALIDATION_FAILED = 'VALIDATION_FAILED',

  /** El worker de blockchain falló después de los reintentos. */
  BLOCKCHAIN_FAILED = 'BLOCKCHAIN_FAILED',
}

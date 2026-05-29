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

  /** El hash fue registrado en la blockchain de forma exitosa. */
  ON_BLOCKCHAIN = 'ON_BLOCKCHAIN',

  /** La validación PKI o de competencia falló. Estado terminal de error. */
  VALIDATION_FAILED = 'VALIDATION_FAILED',

  /** El worker de blockchain falló después de los reintentos configurados. */
  BLOCKCHAIN_FAILED = 'BLOCKCHAIN_FAILED',
}

/**
 * BlockchainSubmissionException
 *
 * Excepción INTERNA (nunca expuesta al cliente HTTP) que ocurre dentro
 * del worker de BullMQ cuando falla el registro del hash en el Smart Contract.
 *
 * ¿Por qué NO extiende HttpException?
 * Porque esta excepción se lanza en un contexto de worker asíncrono (BullMQ),
 * no dentro de un request HTTP. No hay cliente esperando respuesta.
 * El cliente ya recibió su 202 Accepted.
 *
 * Posibles causas:
 * - El nodo RPC de blockchain no responde (timeout).
 * - La wallet del GAD no tiene fondos para gas.
 * - El Smart Contract fue pausado o la dirección es incorrecta.
 *
 * BullMQ captura esta excepción y reintenta el job según la configuración
 * (3 intentos con backoff exponencial). Si agota los reintentos, el job
 * pasa a estado "failed".
 */
export class BlockchainSubmissionException extends Error {
  constructor(
    message: string,
    public readonly tramiteId: string,
    public readonly pdfHash: string,
    public readonly originalError?: Error,
  ) {
    super(`Blockchain submission failed for trámite ${tramiteId}: ${message}`);
    this.name = 'BlockchainSubmissionException';

    // Preserva el stack trace original para facilitar el debugging.
    if (originalError?.stack) {
      this.stack = `${this.stack}\n--- Caused by ---\n${originalError.stack}`;
    }
  }
}

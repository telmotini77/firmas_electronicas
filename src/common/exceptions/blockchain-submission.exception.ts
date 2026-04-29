/**
 * BlockchainSubmissionException
 *
 * Excepción INTERNA (nunca se expone al cliente HTTP) que ocurre dentro
 * del worker de BullMQ cuando falla el registro del hash en el Smart Contract.
 *
 * ¿Por qué NO extiende HttpException?
 * Porque esta excepción se lanza en un contexto de worker asíncrono (BullMQ),
 * no dentro de un request HTTP. No hay un cliente esperando una respuesta.
 * El cliente ya recibió su 202 Accepted y se fue.
 *
 * Posibles causas:
 * - El nodo RPC de blockchain no responde.
 * - La wallet del GAD no tiene fondos para gas (en redes con costo).
 * - El Smart Contract fue pausado o la dirección es incorrecta.
 * - Timeout en la transacción (>30s).
 *
 * Cuando BullMQ captura esta excepción, reintenta el job según la
 * configuración (3 intentos con backoff exponencial). Si agota los
 * reintentos, el job va a la Dead Letter Queue.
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

    // Preserva el stack trace original si existe, lo que facilita
    // el debugging cuando el error viene de ethers.js o del RPC.
    if (originalError?.stack) {
      this.stack = `${this.stack}\n--- Caused by ---\n${originalError.stack}`;
    }
  }
}

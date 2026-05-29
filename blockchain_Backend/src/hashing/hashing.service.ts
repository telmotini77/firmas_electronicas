import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';

@Injectable()
export class HashingService {
  private readonly logger = new Logger(HashingService.name);

  /**
   * Genera el hash de identidad del usuario a partir de su cédula.
   * Se calcula UNA sola vez y se almacena como índice único.
   * NUNCA se sube la cédula en texto plano a la blockchain.
   */
  generateUserHash(cedula: string): string {
    const hash = createHash('sha256').update(`user:${cedula}`).digest('hex');
    this.logger.debug(`User hash generado: ${hash.substring(0, 16)}...`);
    return hash;
  }

  /**
   * Genera el hash del documento a partir del contenido binario del PDF.
   * Si el mismo PDF se sube dos veces, genera el mismo hash (deduplicación).
   */
  generateDocumentHash(pdfBuffer: Buffer): string {
    const hash = createHash('sha256').update(pdfBuffer).digest('hex');
    this.logger.debug(
      `Doc hash generado (${(pdfBuffer.length / 1024).toFixed(1)} KB): ${hash.substring(0, 16)}...`,
    );
    return hash;
  }

  /**
   * Genera el hash compuesto del PROCESO — el ÚNICO hash que va a blockchain.
   *
   * Prueba de forma inalterable:
   * - QUIÉN firmó (userHash → derivado de la cédula)
   * - QUÉ firmó  (docHash  → hash SHA-256 del PDF)
   * - PARA QUÉ   (tramiteId → identificador del expediente)
   *
   * Verificación posterior:
   * 1. Toma la cédula del firmante → recalcula userHash
   * 2. Toma el PDF original → recalcula docHash
   * 3. Toma el tramiteId del expediente
   * 4. Recalcula processHash y compara con blockchain
   * 5. Si coincide → el documento es auténtico e inalterado
   */
  generateProcessHash(
    userHash: string,
    docHash: string,
    tramiteId: string,
  ): string {
    const composite = `${userHash}:${docHash}:${tramiteId}`;
    const hash = createHash('sha256').update(composite).digest('hex');
    this.logger.log(`Process hash generado: ${hash.substring(0, 16)}...`);
    return hash;
  }
}

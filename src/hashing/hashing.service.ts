import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';

/**
 * HashingService — Servicio de Hashing Criptográfico (SHA-256).
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ ES UN HASH Y POR QUÉ SHA-256?                             │
 * │                                                                    │
 * │  Un hash es una "huella digital" matemática de un archivo.        │
 * │  Propiedades clave:                                                │
 * │                                                                    │
 * │  1. DETERMINISTA: El mismo archivo siempre produce el mismo hash. │
 * │  2. UNIDIRECCIONAL: No se puede reconstruir el archivo desde      │
 * │     el hash. Esto es CRÍTICO para la LOPDP.                      │
 * │  3. RESISTENTE A COLISIONES: Es prácticamente imposible que dos   │
 * │     archivos diferentes produzcan el mismo hash.                  │
 * │  4. EFECTO AVALANCHA: Cambiar 1 bit del archivo cambia ~50%      │
 * │     de los bits del hash.                                         │
 * │                                                                    │
 * │  SHA-256 produce un hash de 256 bits (64 caracteres hex).         │
 * │  Es el estándar usado por Bitcoin, Ethereum y certificados SSL.   │
 * │                                                                    │
 * │  Ejemplo:                                                          │
 * │  "Hola" → 3c92d...a9f1 (64 chars)                                │
 * │  "Holá" → e718f...b204 (64 chars, COMPLETAMENTE diferente)        │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿POR QUÉ ESTE SERVICIO ES CLAVE PARA LA LOPDP?
 *
 * La Ley Orgánica de Protección de Datos Personales de Ecuador exige
 * el "Derecho a la Eliminación". Si subiéramos el PDF completo a la
 * blockchain, sería IMPOSIBLE eliminarlo (la blockchain es inmutable).
 *
 * La solución: Solo subimos el HASH del PDF a la blockchain.
 * - El hash NO contiene datos personales (es irreversible).
 * - Si alguien ejerce su derecho a eliminación, borramos el PDF
 *   de nuestra base de datos. El hash en blockchain se vuelve
 *   un número sin significado.
 * - PERO, si necesitamos PROBAR que un documento existió en cierta
 *   fecha, recalculamos el hash del PDF y lo comparamos con el
 *   hash registrado en blockchain.
 *
 * ¿POR QUÉ USAMOS `crypto` NATIVO DE NODE.JS?
 *
 * - Ya está incluido en Node.js, no necesita dependencias externas.
 * - Está implementado en C++ (binding a OpenSSL), es extremadamente
 *   rápido y NO bloquea el Event Loop significativamente.
 * - Es una operación CPU-bound de ~1ms para un PDF de 10MB.
 */
@Injectable()
export class HashingService {
  private readonly logger = new Logger(HashingService.name);

  /**
   * calculateSha256 — Calcula el hash SHA-256 de un buffer.
   *
   * @param buffer - El contenido binario del PDF.
   * @returns El hash como string hexadecimal de 64 caracteres.
   *
   * Ejemplo de retorno: "a3f2b8c9d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1"
   *
   * NOTA SOBRE EL EVENT LOOP:
   * crypto.createHash().update().digest() es síncrono, pero es tan
   * rápido que no bloquea el Event Loop de forma perceptible.
   * Para archivos >100MB, se debería usar createHash con streams
   * para no cargar todo en memoria.
   */
  calculateSha256(buffer: Buffer): string {
    this.logger.debug(`Calculando SHA-256 para buffer de ${buffer.length} bytes...`);

    const hash = createHash('sha256')  // Crea instancia del hasher
      .update(buffer)                  // Alimenta el buffer completo
      .digest('hex');                  // Obtiene el resultado en hexadecimal

    this.logger.log(`Hash SHA-256 calculado: ${hash.substring(0, 16)}...`);
    return hash;
  }

  /**
   * generateDocumentFingerprint — Genera un fingerprint compuesto
   * que incluye metadata del trámite junto con el hash del PDF.
   *
   * ¿POR QUÉ UN FINGERPRINT COMPUESTO?
   *
   * El hash del PDF solo prueba que "este archivo existió".
   * El fingerprint compuesto prueba que "este archivo se procesó
   * en el contexto de ESTE trámite en ESTA fecha".
   *
   * Esto es útil cuando el mismo PDF se usa en múltiples trámites.
   * Cada trámite genera un fingerprint diferente porque incluye
   * el tramiteId y el timestamp.
   *
   * @param pdfHash - Hash SHA-256 del PDF.
   * @param tramiteId - Identificador único del trámite.
   * @param timestamp - Momento del procesamiento.
   * @returns Hash compuesto que vincula el PDF con el trámite.
   */
  generateDocumentFingerprint(
    pdfHash: string,
    tramiteId: string,
    timestamp: Date,
  ): string {
    // Concatenamos los tres componentes y hasheamos el resultado.
    // El orden importa: cambiar el orden cambia el hash.
    const composite = `${pdfHash}:${tramiteId}:${timestamp.toISOString()}`;

    const fingerprint = createHash('sha256')
      .update(composite)
      .digest('hex');

    this.logger.debug(
      `Fingerprint compuesto generado para trámite ${tramiteId}: ` +
      `${fingerprint.substring(0, 16)}...`,
    );

    return fingerprint;
  }
}

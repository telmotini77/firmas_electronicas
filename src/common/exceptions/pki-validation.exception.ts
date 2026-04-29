import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * PkiValidationException
 *
 * Se lanza cuando la validación de la firma electrónica del PDF falla.
 * Esto puede ocurrir por varias razones:
 *
 * - El PDF no contiene un bloque de firma PKCS#7/CMS.
 * - El certificado X.509 del firmante está expirado.
 * - La integridad del documento fue comprometida (el PDF fue modificado
 *   después de firmarse).
 * - El certificado no fue emitido por una CA acreditada en Ecuador
 *   (BCE, Security Data, ANF, Uanataca).
 * - No se pudo extraer la cédula del campo serialNumber del certificado.
 *
 * ¿Por qué HttpStatus.UNPROCESSABLE_ENTITY (422)?
 * Porque el archivo fue recibido correctamente (no es un 400 Bad Request),
 * pero su contenido no puede ser procesado porque la firma no es válida.
 * El RFC 4918 define 422 como "la solicitud está bien formada pero no se
 * puede procesar debido a errores semánticos".
 */
export class PkiValidationException extends HttpException {
  constructor(
    public readonly reason: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(
      {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        error: 'PKI_VALIDATION_FAILED',
        message: `La firma electrónica del documento no es válida: ${reason}`,
        details,
        timestamp: new Date().toISOString(),
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

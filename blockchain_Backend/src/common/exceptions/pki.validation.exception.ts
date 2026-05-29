import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * PkiValidationException
 *
 * Se lanza cuando la validación de la firma electrónica del PDF falla.
 * Posibles causas:
 * - El PDF no contiene un bloque de firma PKCS#7/CMS.
 * - El certificado X.509 del firmante está expirado.
 * - La CA emisora no está acreditada en Ecuador (BCE, Security Data, ANF, Uanataca).
 * - No se pudo extraer la cédula del campo serialNumber del certificado.
 *
 * ¿Por qué 422 Unprocessable Entity?
 * El archivo fue recibido correctamente, pero su contenido no puede ser procesado
 * porque la firma no es válida. RFC 4918 define 422 como "solicitud bien formada
 * pero no procesable por errores semánticos".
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

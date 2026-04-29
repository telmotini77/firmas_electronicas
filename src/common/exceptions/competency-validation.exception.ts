import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * CompetencyValidationException
 *
 * Se lanza cuando el firmante del documento NO posee el título profesional
 * requerido para el tipo de trámite solicitado.
 *
 * Ejemplo: Un trámite de permiso de construcción requiere un Arquitecto,
 * pero el firmante tiene registrado un título de Ingeniero Eléctrico.
 *
 * ¿Por qué HttpStatus.FORBIDDEN (403)?
 * El firmante fue autenticado correctamente (su firma es válida), pero
 * NO tiene la autorización (competencia profesional) para este trámite
 * específico. Esto es una falla de AUTORIZACIÓN, no de autenticación.
 *
 * Analogía: Tienes tu cédula (te identificaste) pero no tienes licencia
 * de conducir (no puedes manejar). La firma probó quién eres, pero no
 * que tengas permiso para hacer esto.
 */
export class CompetencyValidationException extends HttpException {
  constructor(
    public readonly cedula: string,
    public readonly requiredTitle: string,
    public readonly actualTitle?: string,
  ) {
    // NOTA LOPDP: En producción, la cédula NO se incluiría en el response
    // al cliente. Solo se logea internamente. Aquí se incluye para debugging
    // del prototipo.
    super(
      {
        statusCode: HttpStatus.FORBIDDEN,
        error: 'COMPETENCY_VALIDATION_FAILED',
        message: `El firmante no posee el título profesional requerido: ${requiredTitle}`,
        details: {
          requiredTitle,
          actualTitle: actualTitle ?? 'No registrado en SENECYT',
        },
        timestamp: new Date().toISOString(),
      },
      HttpStatus.FORBIDDEN,
    );
  }
}

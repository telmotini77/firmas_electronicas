import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * CompetencyValidationException
 *
 * Se lanza cuando el firmante NO posee el título profesional requerido
 * para el tipo de trámite solicitado.
 *
 * ¿Por qué 403 Forbidden?
 * El firmante fue autenticado correctamente (su firma PKI es válida), pero
 * NO tiene autorización (competencia profesional) para este trámite específico.
 * Es una falla de AUTORIZACIÓN, no de autenticación.
 */
export class CompetencyValidationException extends HttpException {
  constructor(
    public readonly cedula: string,
    public readonly requiredTitle: string,
    public readonly actualTitle?: string,
  ) {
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

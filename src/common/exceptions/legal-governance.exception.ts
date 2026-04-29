import { ForbiddenException } from '@nestjs/common';

/**
 * LegalGovernanceException
 *
 * Se lanza cuando un usuario intenta realizar una operación sin haber
 * aceptado la versión vigente de los Términos y Condiciones (T&C).
 *
 * ¿Por qué es una excepción separada y no un simple 403 genérico?
 *
 * Porque en un sistema de gobernanza dinámica, los T&C pueden cambiar
 * en cualquier momento (por ejemplo, cuando se aprueba una nueva ordenanza
 * municipal o cuando la LOPDP emite nuevas directrices). Cuando esto ocurre:
 *
 * 1. Se incrementa la versión vigente (e.g., de "2.0" a "2.1").
 * 2. TODOS los usuarios deben re-aceptar los nuevos T&C.
 * 3. Hasta que lo hagan, sus requests son rechazados con esta excepción.
 *
 * Esto asegura que ningún documento se procese bajo términos legales
 * desactualizados, lo cual podría invalidar todo el trámite.
 *
 * Extiende ForbiddenException (no HttpException) porque semánticamente
 * un usuario que no aceptó los T&C "no tiene permiso" para operar,
 * incluso si su firma y credenciales son válidas.
 */
export class LegalGovernanceException extends ForbiddenException {
  constructor(
    public readonly currentVersion: string,
    public readonly userVersion: string,
  ) {
    super({
      statusCode: 403,
      error: 'LEGAL_GOVERNANCE_REJECTED',
      message:
        `Debe aceptar los Términos y Condiciones versión ${currentVersion}. ` +
        `Su versión aceptada es: ${userVersion || 'ninguna'}.`,
      action: 'ACCEPT_TERMS_AND_CONDITIONS',
      requiredVersion: currentVersion,
      timestamp: new Date().toISOString(),
    });
  }
}

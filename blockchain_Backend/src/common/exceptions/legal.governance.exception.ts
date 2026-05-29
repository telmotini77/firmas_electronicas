import { ForbiddenException } from '@nestjs/common';

/**
 * LegalGovernanceException
 *
 * Se lanza cuando un usuario intenta operar sin haber aceptado la versión
 * vigente de los Términos y Condiciones (T&C).
 *
 * Cuando se actualizan los T&C (p.ej., nueva ordenanza municipal o directriz
 * LOPDP), todos los usuarios deben re-aceptarlos. Hasta entonces, sus
 * requests son rechazados con esta excepción.
 *
 * Extiende ForbiddenException porque el usuario "no tiene permiso" para
 * operar bajo términos legales desactualizados, incluso si su firma es válida.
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

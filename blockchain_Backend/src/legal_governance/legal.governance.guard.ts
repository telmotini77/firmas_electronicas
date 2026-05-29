import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { LegalGovernanceException } from '../common/exceptions';

/**
 * LegalGovernanceGuard — Guard de Gobernanza Legal.
 *
 * Verifica que el consumidor de la API haya aceptado la versión vigente
 * de los Términos y Condiciones (T&C) antes de procesar cualquier documento.
 *
 * USO: Aplicar con @UseGuards(LegalGovernanceGuard) en el Controller.
 *
 * El cliente DEBE enviar el header:
 *   x-tos-version: 2.0
 *
 * Si no lo envía o está desactualizado → HTTP 403 con acción requerida.
 *
 * En producción, la versión vigente se leería de una tabla de configuración
 * en la BD o de un servicio centralizado (p.ej., AWS AppConfig), para
 * poder actualizarla sin redesplegar el backend.
 */
@Injectable()
export class LegalGovernanceGuard implements CanActivate {
  private readonly logger = new Logger(LegalGovernanceGuard.name);

  private static readonly CURRENT_TOS_VERSION = '2.0';

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const userTosVersion = request.headers['x-tos-version'] as string;

    if (!userTosVersion) {
      this.logger.warn(
        `Request rechazado — Sin header x-tos-version. ` +
          `IP: ${request.ip}, Path: ${request.path}`,
      );
      throw new LegalGovernanceException(
        LegalGovernanceGuard.CURRENT_TOS_VERSION,
        'no proporcionada',
      );
    }

    if (userTosVersion !== LegalGovernanceGuard.CURRENT_TOS_VERSION) {
      this.logger.warn(
        `Request rechazado — T&C desactualizados. ` +
          `Requerida: v${LegalGovernanceGuard.CURRENT_TOS_VERSION}, ` +
          `Recibida: v${userTosVersion}, IP: ${request.ip}`,
      );
      throw new LegalGovernanceException(
        LegalGovernanceGuard.CURRENT_TOS_VERSION,
        userTosVersion,
      );
    }

    this.logger.debug(
      `Gobernanza OK — T&C v${userTosVersion} aceptados. Path: ${request.path}`,
    );
    return true;
  }
}

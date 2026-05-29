import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { LegalGovernanceException } from '../common/exceptions';
import { TermsService } from './terms.service';

/**
 * LegalGovernanceGuard — Guard de Gobernanza Legal.
 *
 * Verifica que el consumidor de la API haya aceptado la versión vigente
 * de los Términos y Condiciones (T&C) antes de procesar cualquier documento.
 *
 * USO: Aplicar con @UseGuards(JwtAuthGuard, LegalGovernanceGuard) en el Controller.
 *
 * Si no ha aceptado la versión actual → HTTP 403.
 */
@Injectable()
export class LegalGovernanceGuard implements CanActivate {
  private readonly logger = new Logger(LegalGovernanceGuard.name);

  constructor(private readonly termsService: TermsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as any).user;

    if (!user || !user.sub) {
      this.logger.warn('LegalGovernanceGuard: User no autenticado');
      // No bloqueamos aquí por falta de auth (eso lo hace JwtAuthGuard)
      // Pero si llegamos aquí sin user, asumimos fallo de gobernanza o falta de JwtAuthGuard.
      return false; 
    }

    const currentVersion = this.termsService.getCurrentVersion();
    const hasAccepted = await this.termsService.hasUserAccepted(user.sub, currentVersion);

    if (!hasAccepted) {
      this.logger.warn(
        `Request rechazado — T&C no aceptados o desactualizados. ` +
          `Requerida: v${currentVersion}, Usuario ID: ${user.sub}, IP: ${request.ip}`,
      );
      
      // Lanzamos excepción específica de gobernanza legal
      throw new LegalGovernanceException(currentVersion, 'No aceptada');
    }

    this.logger.debug(
      `Gobernanza OK — T&C v${currentVersion} aceptados por usuario ${user.sub}. Path: ${request.path}`,
    );
    return true;
  }
}

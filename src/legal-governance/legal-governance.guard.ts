import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { LegalGovernanceException } from '../common/exceptions';

/**
 * LegalGovernanceGuard — Gobernanza Dinámica de Términos y Condiciones.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ PROBLEMA RESUELVE?                                         │
 * │                                                                    │
 * │  En un sistema gubernamental, las normativas cambian. Cuando el   │
 * │  GAD actualiza sus Términos y Condiciones (por ejemplo, porque    │
 * │  se emitió una nueva ordenanza sobre ordenamiento territorial),   │
 * │  TODOS los usuarios deben re-aceptar los nuevos términos antes   │
 * │  de poder seguir operando.                                        │
 * │                                                                    │
 * │  Si procesáramos un documento bajo términos desactualizados,      │
 * │  el trámite podría ser legalmente inválido.                       │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * ¿CÓMO FUNCIONA?
 *
 * 1. El Guard intercepta ANTES de que el request llegue al Controller.
 *    Es la primera barrera de defensa en el pipeline de NestJS:
 *
 *    Request → Guard → Interceptor → Pipe → Controller → Service
 *
 * 2. Extrae la versión de T&C que el usuario aceptó. Esta puede venir de:
 *    - Un header HTTP custom: `x-tos-version`
 *    - Un claim en el JWT del usuario (en producción)
 *    - Un query param (solo para debugging)
 *
 * 3. Compara contra la versión vigente (`CURRENT_TOS_VERSION`).
 *
 * 4. Si no coincide → lanza LegalGovernanceException (403 Forbidden).
 *    El usuario debe ir a la UI, leer los nuevos términos, aceptarlos,
 *    y entonces su token/header se actualiza con la nueva versión.
 *
 * ¿POR QUÉ ES UN GUARD Y NO UN MIDDLEWARE?
 *
 * - Los Guards en NestJS tienen acceso al contexto de ejecución completo
 *   (ExecutionContext), incluyendo metadata del handler y la clase.
 * - Esto permite usar decoradores como @SkipGovernanceCheck() en endpoints
 *   que no requieran T&C (ej: health checks, endpoints públicos).
 * - Un Middleware no tiene acceso a esta metadata de reflexión.
 *
 * ¿POR QUÉ VERSIÓN "2.0" Y NO UN BOOLEANO?
 *
 * Un booleano (`aceptó: true/false`) no sirve porque cuando los T&C
 * cambian, necesitas saber SI el usuario aceptó la versión ACTUAL,
 * no solo si aceptó "alguna" versión. Con versionamiento semántico
 * puedes:
 * - Diferenciar cambios mayores (2.0 → 3.0: nueva ley) de menores
 *   (2.0 → 2.1: corrección de redacción).
 * - Mantener un historial de qué versión aceptó cada usuario y cuándo.
 */
@Injectable()
export class LegalGovernanceGuard implements CanActivate {
  private readonly logger = new Logger(LegalGovernanceGuard.name);

  /**
   * Versión vigente de los Términos y Condiciones.
   * En producción, esto se leería de una tabla de configuración en la BD
   * o de un servicio de configuración centralizado (ej: AWS AppConfig).
   */
  private static readonly CURRENT_TOS_VERSION = '2.0';

  /**
   * canActivate — Método requerido por la interfaz CanActivate.
   *
   * @param context - El contexto de ejecución de NestJS. Contiene
   *                  el request HTTP, el handler del controller, etc.
   * @returns true si el request puede continuar, o lanza una excepción.
   *
   * NestJS llama a este método automáticamente antes de cada request
   * que tenga aplicado este Guard (via @UseGuards o como guard global).
   */
  canActivate(context: ExecutionContext): boolean {
    // Extraemos el objeto Request de Express del contexto de NestJS.
    // switchToHttp() es necesario porque NestJS también soporta
    // WebSockets y gRPC; aquí le decimos "estamos en contexto HTTP".
    const request = context.switchToHttp().getRequest<Request>();

    // Extraemos la versión de T&C que el usuario dice haber aceptado.
    // Usamos el operador 'as string' porque los headers pueden ser
    // string | string[] | undefined, y sabemos que este es un string.
    const userTosVersion = request.headers['x-tos-version'] as string;

    // CASO 1: El usuario no envió el header en absoluto.
    // Esto significa que nunca ha aceptado ningún T&C.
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

    // CASO 2: El usuario envió una versión pero no es la vigente.
    // Esto ocurre típicamente cuando se actualizaron los T&C
    // y el usuario aún tiene la versión anterior en su token/sesión.
    if (userTosVersion !== LegalGovernanceGuard.CURRENT_TOS_VERSION) {
      this.logger.warn(
        `Request rechazado — Versión de T&C desactualizada. ` +
        `Requerida: ${LegalGovernanceGuard.CURRENT_TOS_VERSION}, ` +
        `Recibida: ${userTosVersion}, IP: ${request.ip}`,
      );
      throw new LegalGovernanceException(
        LegalGovernanceGuard.CURRENT_TOS_VERSION,
        userTosVersion,
      );
    }

    // CASO 3: Todo OK. La versión coincide.
    // Retornar 'true' le dice a NestJS "este request puede pasar".
    this.logger.debug(
      `Gobernanza OK — T&C v${userTosVersion} aceptados. Path: ${request.path}`,
    );
    return true;
  }
}

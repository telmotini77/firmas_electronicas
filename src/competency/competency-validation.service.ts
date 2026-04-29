import { Injectable, Logger } from '@nestjs/common';
import { ProfessionalTitle } from '../common/enums';
import { CompetencyValidationException } from '../common/exceptions';

/**
 * Resultado de la consulta al servicio SENECYT/DINARP.
 */
export interface CompetencyValidationResult {
  isValid: boolean;
  registeredTitle: ProfessionalTitle | null;
  registrationNumber: string | null;
  institutionName: string | null;
}

/**
 * CompetencyValidationService — Validación de Competencia Profesional.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  ¿QUÉ ES LA VALIDACIÓN DE COMPETENCIA?                           │
 * │                                                                    │
 * │  Es el segundo paso de la "doble validación". Mientras que PKI    │
 * │  responde "¿QUIÉN firmó?" (autenticación), este servicio responde │
 * │  "¿PUEDE firmar este tipo de trámite?" (autorización).           │
 * │                                                                    │
 * │  Ejemplo concreto:                                                │
 * │  - Un permiso de construcción REQUIERE firma de un Arquitecto.    │
 * │  - La firma PKI confirma que firmó "Juan Pérez" con cédula X.     │
 * │  - Este servicio consulta SENECYT y confirma que Juan Pérez       │
 * │    tiene registrado un título de Arquitecto.                      │
 * │  - Si Juan fuera Abogado, la firma sería VÁLIDA (PKI pasa)       │
 * │    pero NO AUTORIZADA (competencia falla).                        │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * SENECYT (Secretaría de Educación Superior, Ciencia, Tecnología e
 * Innovación) mantiene el Registro Nacional de Títulos Profesionales.
 * Todo título universitario obtenido en Ecuador o reconocido por
 * apostilla debe estar registrado ahí.
 *
 * IMPLEMENTACIÓN ACTUAL: MOCK
 *
 * En producción, la integración con SENECYT se haría mediante:
 *
 * Opción A: Web Scraping con Puppeteer
 *   - SENECYT tiene un portal público de consulta por cédula.
 *   - Se automatiza la consulta con headless browser.
 *   - Ventaja: Gratis. Desventaja: Frágil ante cambios del portal.
 *
 * Opción B: API REST (si existe convenio interinstitucional)
 *   - El GAD solicita acceso formal a la API de SENECYT.
 *   - Ventaja: Estable. Desventaja: Requiere trámite burocrático.
 *
 * Opción C: Integración con DINARP (Registro Civil)
 *   - Para datos de identidad complementarios.
 */
@Injectable()
export class CompetencyValidationService {
  private readonly logger = new Logger(CompetencyValidationService.name);

  /**
   * Base de datos mock de títulos profesionales.
   *
   * En producción, esto se reemplaza por la consulta HTTP a SENECYT.
   * Usamos un Map porque la búsqueda por cédula es O(1).
   */
  private readonly mockSenecytDatabase = new Map<string, {
    title: ProfessionalTitle;
    registrationNumber: string;
    institutionName: string;
  }>([
    [
      '0102030405',
      {
        title: ProfessionalTitle.ARCHITECT,
        registrationNumber: 'REG-2020-001234',
        institutionName: 'Universidad de Cuenca',
      },
    ],
    [
      '0908070605',
      {
        title: ProfessionalTitle.CIVIL_ENGINEER,
        registrationNumber: 'REG-2019-005678',
        institutionName: 'Escuela Politécnica Nacional',
      },
    ],
    [
      '1712345678',
      {
        title: ProfessionalTitle.ENVIRONMENTAL_ENGINEER,
        registrationNumber: 'REG-2021-009012',
        institutionName: 'Universidad Central del Ecuador',
      },
    ],
  ]);

  /**
   * validateProfessionalTitle — Verifica si el firmante tiene el título
   * profesional requerido para el tipo de trámite.
   *
   * @param cedula - Cédula extraída del certificado X.509 por PkiValidationService.
   * @param requiredTitle - El título que exige este tipo de trámite.
   *
   * @returns CompetencyValidationResult con los datos del título.
   * @throws CompetencyValidationException si no tiene el título requerido.
   *
   * FLUJO:
   * 1. Consulta la "API" de SENECYT con la cédula.
   * 2. Si no encuentra registros → lanza excepción.
   * 3. Si encuentra pero el título no coincide → lanza excepción.
   * 4. Si el título coincide → retorna resultado exitoso.
   */
  async validateProfessionalTitle(
    cedula: string,
    requiredTitle: ProfessionalTitle,
  ): Promise<CompetencyValidationResult> {
    this.logger.log(
      `Consultando SENECYT para cédula ${cedula.substring(0, 4)}**** ` +
      `— Título requerido: ${requiredTitle}`,
    );

    // Simular latencia de red al consultar servicio externo (100-300ms).
    // Esto es CRÍTICO para el prototipo porque demuestra por qué
    // necesitamos procesamiento asíncrono: si SENECYT está lento,
    // el endpoint no debería bloquearse.
    await this.simulateNetworkLatency();

    // Buscar en la "base de datos" mock de SENECYT
    const record = this.mockSenecytDatabase.get(cedula);

    // CASO 1: Cédula no encontrada en SENECYT
    if (!record) {
      this.logger.warn(
        `Cédula ${cedula.substring(0, 4)}**** NO encontrada en SENECYT`,
      );
      throw new CompetencyValidationException(
        cedula,
        requiredTitle,
        undefined,
      );
    }

    // CASO 2: Tiene título pero NO es el requerido
    if (record.title !== requiredTitle) {
      this.logger.warn(
        `Título no coincide — Requerido: ${requiredTitle}, ` +
        `Registrado: ${record.title}`,
      );
      throw new CompetencyValidationException(
        cedula,
        requiredTitle,
        record.title,
      );
    }

    // CASO 3: Todo OK, el título coincide
    this.logger.log(
      `Competencia profesional verificada ✓ — ${record.title} ` +
      `de ${record.institutionName}`,
    );

    return {
      isValid: true,
      registeredTitle: record.title,
      registrationNumber: record.registrationNumber,
      institutionName: record.institutionName,
    };
  }

  /**
   * Simula la latencia de red al consultar un servicio externo.
   * En producción, un HttpService real tendría esta latencia naturalmente.
   */
  private simulateNetworkLatency(): Promise<void> {
    const delay = Math.floor(Math.random() * 200) + 100; // 100-300ms
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}

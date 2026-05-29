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

@Injectable()
export class CompetencyValidationService {
  private readonly logger = new Logger(CompetencyValidationService.name);

  /**
   * Base de datos mock de títulos profesionales.
   *
   * En producción, esto se reemplaza por la consulta HTTP a la API de
   * SENECYT/DINARP. Usamos un Map porque la búsqueda por cédula es O(1).
   */
  private readonly mockSenecytDatabase = new Map<
    string,
    {
      title: ProfessionalTitle;
      registrationNumber: string;
      institutionName: string;
    }
  >([
    [
      '0102030405',
      {
        title: ProfessionalTitle.ARCHITECT,
        registrationNumber: 'REG-2020-001234',
        institutionName: 'Universidad de Cuenca',
      },
    ],
    [
      '0107424657',
      {
        title: ProfessionalTitle.ARCHITECT,
        registrationNumber: 'REG-2023-009999',
        institutionName: 'Universidad Nacional de Loja',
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
   * @param cedula - Cédula extraída del certificado X.509.
   * @param requiredTitle - El título que exige este tipo de trámite.
   *
   * FLUJO:
   * 1. Consulta la "API" de SENECYT con la cédula.
   * 2. Si no encuentra registros → lanza CompetencyValidationException.
   * 3. Si el título no coincide → lanza CompetencyValidationException.
   * 4. Si el título coincide → retorna resultado exitoso.
   */
  async extractProfessionalDataForManualVerification(
    cedula: string,
    requiredTitle: ProfessionalTitle,
  ): Promise<CompetencyValidationResult> {
    this.logger.log(
      `Extrayendo datos de la firma para verificación manual SENECYT — Cédula: ${cedula.substring(0, 4)}**** ` +
        `— Título requerido: ${requiredTitle}`,
    );

    // Simular que sacamos los datos del profesional de la firma o de un registro preliminar.
    // En este caso, ya no validamos contra el mock estricto que lanzaba excepción,
    // sino que devolvemos un objeto indicando que requiere validación.
    
    // Tratamos de buscar si lo tenemos pre-registrado en el mock, solo para propósitos informativos.
    const record = this.mockSenecytDatabase.get(cedula);

    const titleToSave = record ? record.title : requiredTitle;
    const institutionToSave = record ? record.institutionName : 'Pendiente de verificación manual';
    const registrationNumberToSave = record ? record.registrationNumber : 'Pendiente';

    this.logger.log(
      `Datos extraídos para validación manual: Título reclamado: ${titleToSave}`,
    );

    return {
      isValid: false, // Ahora es false por defecto hasta que la secretaria lo apruebe
      registeredTitle: titleToSave,
      registrationNumber: registrationNumberToSave,
      institutionName: institutionToSave,
    };
  }

  /**
   * Simula la latencia de red al consultar un servicio externo.
   * En producción, se reemplaza por una llamada real al API de SENECYT.
   */
  private simulateNetworkLatency(): Promise<void> {
    const delay = Math.floor(Math.random() * 200) + 100;
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}

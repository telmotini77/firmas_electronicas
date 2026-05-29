import { IsEnum, IsNotEmpty, IsString, Length } from 'class-validator';
import { ProfessionalTitle } from '../../common/enums';

/**
 * VerifyDocumentDto — Data Transfer Object para la carga de documentos.
 *
 * Define el contrato del endpoint POST /signature-verification/verify:
 * "Para verificar un documento, DEBES enviar estos campos con estos formatos."
 *
 * NestJS valida automáticamente (via ValidationPipe global) que el body
 * del request cumple el contrato. Si no cumple → 400 Bad Request con errores.
 *
 * NOTA: El PDF se envía como multipart/form-data. Este DTO valida
 * los campos de texto que acompañan al archivo.
 */
export class VerifyDocumentDto {
  /**
   * ID del trámite en el sistema del GAD.
   * Formato esperado: "PERM-CONST-2026-00123"
   */
  @IsNotEmpty({ message: 'El ID del trámite es obligatorio' })
  @IsString({ message: 'El ID del trámite debe ser un texto' })
  @Length(5, 50, {
    message: 'El ID del trámite debe tener entre 5 y 50 caracteres',
  })
  solicitudId: string;

  /**
   * Título profesional requerido para este tipo de trámite.
   * Se valida contra el enum ProfessionalTitle (ARCHITECT, CIVIL_ENGINEER, etc.)
   */
  @IsNotEmpty({ message: 'El título profesional requerido es obligatorio' })
  @IsEnum(ProfessionalTitle, {
    message:
      `El título profesional debe ser uno de: ` +
      `${Object.values(ProfessionalTitle).join(', ')}`,
  })
  requiredTitle: ProfessionalTitle;
}

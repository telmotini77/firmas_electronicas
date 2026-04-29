import { IsEnum, IsNotEmpty, IsString, Length } from 'class-validator';
import { ProfessionalTitle } from '../../common/enums';

/**
 * UploadDocumentDto — Data Transfer Object para la carga de documentos.
 *
 * ¿QUÉ ES UN DTO?
 *
 * Un DTO (Data Transfer Object) es una clase que define la FORMA exacta
 * de los datos que el Controller espera recibir. Funciona como un contrato:
 *
 * "Para subir un documento, DEBES enviarme estos campos con estos formatos."
 *
 * NestJS usa los decoradores de 'class-validator' para validar automáticamente
 * que el body del request cumple con el contrato. Si no cumple, retorna un
 * 400 Bad Request con los errores específicos, sin que el código del
 * Controller o Service se ejecute.
 *
 * ¿POR QUÉ NO VALIDAR MANUALMENTE EN EL CONTROLLER?
 *
 * 1. Separación de responsabilidades: El Controller no debería saber
 *    las reglas de validación.
 * 2. Reutilización: El mismo DTO se puede usar en múltiples endpoints.
 * 3. Consistencia: Los mensajes de error son uniformes en toda la API.
 * 4. Seguridad: class-validator elimina campos no declarados (whitelist),
 *    evitando inyección de datos inesperados.
 *
 * NOTA: El archivo PDF se envía como multipart/form-data (no JSON).
 * El DTO valida los campos de texto que acompañan al archivo.
 * El archivo en sí se maneja con @UseInterceptors(FileInterceptor).
 */
export class UploadDocumentDto {
  /**
   * ID del trámite en el sistema del GAD.
   *
   * Formato esperado: "PERM-CONST-2026-00123"
   * - PERM = Permiso
   * - CONST = Construcción
   * - 2026 = Año
   * - 00123 = Secuencial
   *
   * @IsNotEmpty() → No puede ser string vacío ni undefined.
   * @IsString() → Debe ser un string (no un número ni un objeto).
   * @Length(5, 50) → Entre 5 y 50 caracteres.
   */
  @IsNotEmpty({ message: 'El ID del trámite es obligatorio' })
  @IsString({ message: 'El ID del trámite debe ser un texto' })
  @Length(5, 50, {
    message: 'El ID del trámite debe tener entre 5 y 50 caracteres',
  })
  tramiteId: string;

  /**
   * Título profesional requerido para este tipo de trámite.
   *
   * El sistema usa este campo para verificar con SENECYT que el
   * firmante tiene el título correcto.
   *
   * @IsEnum() → Solo acepta valores del enum ProfessionalTitle.
   *             Si alguien envía "ABOGADO", el request falla con 400.
   */
  @IsNotEmpty({ message: 'El título profesional requerido es obligatorio' })
  @IsEnum(ProfessionalTitle, {
    message:
      `El título profesional debe ser uno de: ` +
      `${Object.values(ProfessionalTitle).join(', ')}`,
  })
  requiredTitle: ProfessionalTitle;
}

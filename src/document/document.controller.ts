import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { LegalGovernanceGuard } from '../legal-governance/legal-governance.guard';
import { DocumentValidationService } from './document.service';
import { UploadDocumentDto } from './dto/upload-document.dto';

/**
 * DocumentController — Punto de entrada HTTP para la carga de documentos.
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  PIPELINE DE UN REQUEST EN NESTJS                                 │
 * │                                                                    │
 * │  El request pasa por estas capas antes de llegar aquí:            │
 * │                                                                    │
 * │  1. Middleware (ej: CORS, Helmet, Logger)                         │
 * │  2. Guards (ej: LegalGovernanceGuard ← verifica T&C)             │
 * │  3. Interceptors (ej: FileInterceptor ← parsea el archivo)       │
 * │  4. Pipes (ej: ValidationPipe ← valida el DTO)                   │
 * │  5. Controller ← AQUÍ estamos                                    │
 * │  6. Service ← El Controller delega aquí                          │
 * │                                                                    │
 * │  Si cualquier capa anterior falla, el request NUNCA llega aquí.  │
 * │  Esto significa que cuando el código de este Controller se        │
 * │  ejecuta, ya sabemos que:                                         │
 * │  - Los T&C están aceptados (Guard pasó)                          │
 * │  - El archivo fue parseado correctamente (Interceptor pasó)       │
 * │  - El body tiene los campos requeridos (Pipe pasó)                │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * PRINCIPIOS QUE CUMPLE ESTE CONTROLLER:
 *
 * 1. DELGADO (Thin Controller): No tiene lógica de negocio.
 *    Solo recibe, delega al Service, y formatea la respuesta.
 *
 * 2. SINGLE RESPONSIBILITY: Solo maneja la ruta /documents.
 *    No valida firmas, no calcula hashes, no encola.
 *
 * 3. DECLARATIVO: Usa decoradores para configurar comportamiento.
 *    @UseGuards, @UseInterceptors, @HttpCode en lugar de if/else.
 */
@Controller('documents')
export class DocumentController {
  private readonly logger = new Logger(DocumentController.name);

  constructor(
    private readonly documentValidationService: DocumentValidationService,
  ) {}

  /**
   * POST /documents/verify — Recibe un PDF firmado y lo procesa.
   *
   * @UseGuards(LegalGovernanceGuard)
   *   → Antes de ejecutar este método, verifica que el usuario
   *     aceptó los T&C v2.0. Si no → 403 Forbidden.
   *
   * @UseInterceptors(FileInterceptor('file'))
   *   → Parsea el campo 'file' del multipart/form-data y lo
   *     convierte en un objeto Express.Multer.File con:
   *     - file.buffer: Buffer con el contenido binario del PDF.
   *     - file.originalname: Nombre original del archivo.
   *     - file.mimetype: Tipo MIME (debería ser 'application/pdf').
   *     - file.size: Tamaño en bytes.
   *
   * @HttpCode(HttpStatus.ACCEPTED) // 202
   *   → Por defecto, POST retorna 201 Created.
   *     Pero aquí usamos 202 Accepted porque el trabajo NO está
   *     completo aún (la blockchain se procesa después).
   *
   *     ¿Qué significa 202 Accepted?
   *     "Tu solicitud fue recibida y aceptada para procesamiento,
   *      pero aún no se ha completado."
   *     Ref: RFC 7231, Section 6.3.3.
   *
   * @UploadedFile() file
   *   → Extrae el archivo parseado por FileInterceptor.
   *     Es de tipo Express.Multer.File.
   *
   * @Body() dto
   *   → Extrae y valida el body contra UploadDocumentDto.
   *     Si la validación falla, NestJS retorna 400 automáticamente.
   *
   * Ejemplo de request con curl:
   *
   *   curl -X POST http://localhost:3000/documents/verify \
   *     -H "x-tos-version: 2.0" \
   *     -F "file=@plano_arquitectonico.pdf" \
   *     -F "tramiteId=PERM-CONST-2026-00123" \
   *     -F "requiredTitle=ARCHITECT"
   *
   * Ejemplo de response (202 Accepted):
   *
   *   {
   *     "success": true,
   *     "data": {
   *       "tramiteId": "PERM-CONST-2026-00123",
   *       "status": "QUEUED_FOR_BLOCKCHAIN",
   *       "pdfHash": "a3f2b8c9d4e5f6a7...",
   *       "signerName": "CARLOS PAUL GARCIA LOPEZ",
   *       "professionalTitle": "ARCHITECT",
   *       "queueJobId": "blockchain-PERM-CONST-2026-00123",
   *       "message": "Documento validado exitosamente..."
   *     },
   *     "timestamp": "2026-04-29T15:30:00.000Z"
   *   }
   */
  @Post('verify')
  @UseGuards(LegalGovernanceGuard)
  @UseInterceptors(FileInterceptor('file'))
  @HttpCode(HttpStatus.ACCEPTED) // 202
  async verifyDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
  ) {
    // ──────────────────────────────────────────────────────
    // Validación del archivo subido.
    //
    // FileInterceptor ya parseó el multipart, pero necesitamos
    // verificar que realmente se envió un archivo.
    // También validamos el tipo MIME y el tamaño.
    // ──────────────────────────────────────────────────────
    if (!file) {
      throw new BadRequestException(
        'Debe adjuntar un archivo PDF firmado en el campo "file"',
      );
    }

    // Validar tipo MIME
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException(
        `El archivo debe ser un PDF. Tipo recibido: ${file.mimetype}`,
      );
    }

    // Validar tamaño (máximo 50MB)
    const maxSizeBytes = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSizeBytes) {
      throw new BadRequestException(
        `El archivo excede el tamaño máximo permitido de 50MB. ` +
        `Tamaño recibido: ${(file.size / 1024 / 1024).toFixed(2)}MB`,
      );
    }

    this.logger.log(
      `Documento recibido — Trámite: ${dto.tramiteId}, ` +
      `Archivo: ${file.originalname}, ` +
      `Tamaño: ${(file.size / 1024).toFixed(1)} KB`,
    );

    // ──────────────────────────────────────────────────────
    // Delegar toda la lógica al Service.
    //
    // El Controller NO sabe qué hace el Service internamente.
    // Solo le pasa el buffer del PDF y los datos del DTO.
    //
    // Si el Service lanza una excepción (PkiValidationException,
    // CompetencyValidationException, etc.), NestJS la captura
    // automáticamente y la convierte en la respuesta HTTP
    // correspondiente (422, 403, 500, etc.).
    // ──────────────────────────────────────────────────────
    const result = await this.documentValidationService.processDocument(
      file.buffer,
      dto.tramiteId,
      dto.requiredTitle,
    );

    // ──────────────────────────────────────────────────────
    // Formatear la respuesta.
    //
    // Envolvemos el resultado del Service en un envelope estándar.
    // Esto facilita al frontend parsear la respuesta de forma
    // consistente en todos los endpoints de la API.
    //
    // NOTA LOPDP: La respuesta NO incluye la cédula del firmante.
    // Solo incluye datos no-personales y el estado del trámite.
    // ──────────────────────────────────────────────────────
    return {
      success: true,
      data: {
        tramiteId: result.tramiteId,
        status: result.status,
        pdfHash: result.pdfHash,
        documentFingerprint: result.documentFingerprint,
        signerName: result.signerName,
        professionalTitle: result.professionalTitle,
        certificateIssuer: result.certificateIssuer,
        queueJobId: result.queueJobId,
        message: result.message,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

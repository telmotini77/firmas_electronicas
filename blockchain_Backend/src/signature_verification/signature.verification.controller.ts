import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { LegalGovernanceGuard } from '../legal_governance/legal.governance.guard';
import { SignatureVerificationService } from './signature.verification.service';
import { VerifyDocumentDto } from './dto/verify.document.dto';

/**
 * SignatureVerificationController — Endpoint de verificación de firmas.
 *
 * POST /signature-verification/verify
 *   → Recibe un PDF firmado y ejecuta el pipeline de verificación.
 *   → Requiere header x-tos-version: 2.0 (LegalGovernanceGuard).
 *   → Retorna 202 Accepted porque el registro en blockchain es asíncrono.
 *
 * GET /signature-verification/status/:tramiteId
 *   → Consulta el estado de la verificación de un trámite.
 */
@Controller('signature-verification')
export class SignatureVerificationController {
  private readonly logger = new Logger(SignatureVerificationController.name);

  constructor(
    private readonly signatureVerificationService: SignatureVerificationService,
  ) {}

  /**
   * POST /signature-verification/verify
   *
   * @UseGuards(LegalGovernanceGuard)
   *   → Verifica T&C v2.0. Si falta el header o es incorrecto → 403.
   *
   * @UseInterceptors(FileInterceptor('file'))
   *   → Parsea el campo 'file' del multipart/form-data.
   *
   * @HttpCode(202 Accepted)
   *   → El registro blockchain ocurre en background (BullMQ).
   *   → El cliente no debe esperar la confirmación blockchain (puede tardar segundos).
   */
  @Post('verify')
  @UseGuards(LegalGovernanceGuard)
  @UseInterceptors(FileInterceptor('file'))
  @HttpCode(HttpStatus.ACCEPTED)
  async verifyDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: VerifyDocumentDto,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Debe adjuntar un archivo PDF firmado en el campo "file"',
      );
    }

    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException(
        `El archivo debe ser un PDF. Tipo recibido: ${file.mimetype}`,
      );
    }

    const maxSizeBytes = 50 * 1024 * 1024; // 50 MB
    if (file.size > maxSizeBytes) {
      throw new BadRequestException(
        `El archivo excede el máximo de 50MB. ` +
          `Tamaño recibido: ${(file.size / 1024 / 1024).toFixed(2)}MB`,
      );
    }

    this.logger.log(
      `Documento recibido — Solicitud: ${dto.solicitudId}, ` +
        `Archivo: ${file.originalname}, ` +
        `Tamaño: ${(file.size / 1024).toFixed(1)} KB`,
    );

    const result = await this.signatureVerificationService.verifyDocument(
      file.buffer,
      dto.solicitudId,
      dto.requiredTitle,
    );

    return {
      success: true,
      data: {
        solicitudId: result.solicitudId,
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

  /**
   * GET /signature-verification/status/:tramiteId
   * Consulta el estado actual de la verificación de un trámite.
   */
  @Get('status/:tramiteId')
  async getStatus(@Param('tramiteId') tramiteId: string) {
    const verification =
      await this.signatureVerificationService.getVerificationStatus(tramiteId);

    if (!verification) {
      throw new NotFoundException(
        `No se encontró verificación para el trámite: ${tramiteId}`,
      );
    }

    return {
      success: true,
      data: verification,
      timestamp: new Date().toISOString(),
    };
  }
}

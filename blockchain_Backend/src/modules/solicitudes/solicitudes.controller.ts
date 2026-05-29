import { Controller, Get, Post, Body, Param, Patch, UseGuards, Req, UseInterceptors, UploadedFiles } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { SolicitudesService } from './solicitudes.service';
import { JwtAuthGuard } from 'src/infrastructure/http/auth/jwt-auth.guard';
import type { Request } from 'express';
import { SignatureVerificationService } from '../../signature-verification/signature.verification.service';
import { ProfessionalTitle } from '../../common/enums';
import { PrismaService } from '../../database/prisma.service';
import { IpfsService } from '../ipfs/ipfs.service';
import { LegalGovernanceGuard } from '../../legal-governance/legal.governance.guard';

@Controller('solicitudes')
@UseGuards(JwtAuthGuard)
export class SolicitudesController {
  constructor(
    private readonly solicitudesService: SolicitudesService,
    private readonly signatureService: SignatureVerificationService,
    private readonly prisma: PrismaService,
    private readonly ipfsService: IpfsService,
  ) {}

  @Post()
  @UseGuards(LegalGovernanceGuard)
  async create(@Req() req: Request, @Body() body: any) {
    const user = (req as any).user;
    return this.solicitudesService.create(user.sub, body);
  }

  @Get('mis-solicitudes')
  async getMisSolicitudes(@Req() req: Request) {
    const user = (req as any).user;
    return this.solicitudesService.findByCitizen(user.sub);
  }

  @Get()
  async getAll() {
    return this.solicitudesService.findAll();
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.solicitudesService.findOne(id);
  }

  // ─── Enviar solicitud (Pipeline PKI + Blockchain) ────────────────────────────
  @Post(':id/enviar')
  @UseGuards(LegalGovernanceGuard)
  async enviarSolicitud(@Param('id') id: string, @Req() req: Request) {
    const user = (req as any).user;

    const solicitud = await this.prisma.solicitud.findUnique({ where: { id }, include: { anexos: true } });
    if (!solicitud) throw new Error('Solicitud no encontrada');
    if (!solicitud.anexos || solicitud.anexos.length === 0) {
      throw new Error('La solicitud no tiene anexos para firmar');
    }

    const fs = require('fs');
    const path = require('path');
    const cid = solicitud.anexos[0].url;
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const filePath = path.join(uploadsDir, cid);

    let realBuffer: Buffer;
    if (fs.existsSync(filePath)) {
      realBuffer = fs.readFileSync(filePath);
    } else {
      throw new Error('No se pudo localizar el archivo físico del anexo. Por favor sube el archivo nuevamente.');
    }

    const verificationResult = await this.signatureService.verifyDocument(
      realBuffer,
      id,
      ProfessionalTitle.ARCHITECT,
    );

    await this.solicitudesService.updateEstado(id, user.sub, 'PENDIENTE_SECRETARIA', 'Solicitud enviada, firma digital validada y encolada en Blockchain');

    await this.prisma.signatureVerification.updateMany({
      where: { processHash: verificationResult.documentFingerprint },
      data: { solicitudId: id }
    });

    return { success: true, message: 'Solicitud enviada correctamente', signature: verificationResult };
  }

  // ─── Dictamen de Secretaría ──────────────────────────────────────────────────
  @Post(':id/dictamen-secretaria')
  async dictamenSecretaria(@Param('id') id: string, @Req() req: Request, @Body() body: any) {
    const user = (req as any).user;
    const nuevoEstado = body.aprobada ? 'PENDIENTE_TECNICO' : 'OBSERVADO';
    const comentario = body.observaciones?.trim()
      || (body.aprobada
        ? 'Documentación validada y aprobada por Secretaría. Enviada a revisión técnica.'
        : 'Solicitud devuelta al ciudadano con observaciones.');
    return this.solicitudesService.updateEstado(id, user.sub, nuevoEstado, comentario);
  }

  // ─── Verificación Manual SENECYT (Secretaría) ────────────────────────────────
  @Patch(':id/signature-verification/:verificationId/senecyt')
  async verificarSenecyt(
    @Param('id') id: string,
    @Param('verificationId') verificationId: string,
    @Req() req: Request,
    @Body() body: { aprueba: boolean; comentario?: string }
  ) {
    const user = (req as any).user;

    const verification = await this.prisma.signatureVerification.findUnique({
      where: { id: verificationId }
    });

    if (!verification) throw new Error('Registro de verificación no encontrado');

    // Actualizamos el registro de verificación de firmas
    await this.prisma.signatureVerification.update({
      where: { id: verificationId },
      data: {
        senecytVerified: body.aprueba,
        senecytVerifiedAt: new Date(),
        senecytVerifiedById: user.sub
      }
    });

    // Guardamos un log en la verificación
    await this.prisma.verificationLog.create({
      data: {
        verificationId: verificationId,
        stage: 'COMPETENCY_CHECK_MANUAL',
        status: body.aprueba ? 'SUCCESS' : 'FAILURE',
        message: body.comentario || (body.aprueba ? 'Aprobado manualmente por secretaria' : 'Rechazado manualmente por secretaria')
      }
    });

    return { success: true, message: 'Verificación SENECYT actualizada', data: { aprueba: body.aprueba } };
  }

  // ─── Reporte de Inspección Técnica (multipart: comentarios + fotos) ──────────
  @Post(':id/reporte-inspeccion')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'fotos', maxCount: 20 }]))
  async reporteInspeccion(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: any,
    @UploadedFiles() files: { fotos?: Express.Multer.File[] },
  ) {
    const user = (req as any).user;

    // Subir fotos a IPFS/local y registrar como anexos
    const fotos = files?.fotos || [];
    for (const foto of fotos) {
      const cid = await this.ipfsService.uploadDocument(foto.buffer, foto.originalname);
      await this.prisma.anexo.create({
        data: { solicitudId: id, nombre: foto.originalname, tipo: 'INSPECCION_FOTO', url: cid },
      });
    }

    // Avanzar estado a INSPECCION para que el técnico pueda resolver
    await this.solicitudesService.updateEstado(
      id, user.sub, 'INSPECCION',
      body.comentarios || 'Reporte de inspección técnica registrado.',
    );

    return { success: true, message: 'Reporte de inspección registrado', fotosSubidas: fotos.length };
  }

  // ─── Resolución Técnica Final ────────────────────────────────────────────────
  @Post(':id/resolver')
  async resolver(@Param('id') id: string, @Req() req: Request, @Body() body: any) {
    const user = (req as any).user;

    // resolucion: 'APROBADO' → PAGO_PENDIENTE | 'NEGADO' → NEGADO
    const nuevoEstado = body.resolucion === 'APROBADO' ? 'PAGO_PENDIENTE' : 'NEGADO';
    const partes = [body.observaciones];
    if (body.motivoRechazo) partes.push(`Motivo de rechazo: ${body.motivoRechazo}`);
    const comentario = partes.filter(Boolean).join('\n') || `Resolución técnica: ${body.resolucion}`;

    return this.solicitudesService.updateEstado(id, user.sub, nuevoEstado, comentario);
  }

  // ─── Registrar Cobro (Portal Financiero) ────────────────────────────────────
  @Post(':id/cobrar')
  async cobrar(@Param('id') id: string, @Req() req: Request, @Body() body: any) {
    // Generar código de referencia único
    const suffix = (body.concepto || 'TRM').substring(0, 3).toUpperCase().replace(/\s/g, '');
    const refCode = `GAD-${Date.now().toString().slice(-6)}-${suffix}`;

    const paymentOrder = await this.prisma.paymentOrder.upsert({
      where: { solicitudId: id } as any,
      update: { amount: body.monto ?? 50, status: 'PENDING' },
      create: {
        solicitudId: id,
        referenceCode: refCode,
        amount: body.monto ?? 50,
        status: 'PENDING',
      },
    });

    return {
      success: true,
      cobro: {
        id:         paymentOrder.id,
        monto:      Number(paymentOrder.amount),
        concepto:   body.concepto || 'Derechos municipales',
        notas:      body.notas,
        estado:     'PENDIENTE',
        referencia: paymentOrder.referenceCode,
      },
    };
  }

  // ─── Marcar Pago como Recibido ───────────────────────────────────────────────
  @Patch(':id/cobros/pagar')
  async marcarPagado(@Param('id') id: string, @Req() req: Request) {
    const user = (req as any).user;

    // Marcar PaymentOrder como pagada
    await this.prisma.paymentOrder.updateMany({
      where: { solicitudId: id, status: 'PENDING' },
      data: { status: 'PAID' },
    });

    // Avanzar solicitud a APROBADO
    await this.solicitudesService.updateEstado(
      id, user.sub, 'APROBADO',
      'Pago recibido y verificado por el área financiera. Trámite aprobado.',
    );

    return { success: true, message: 'Pago confirmado. Trámite aprobado definitivamente.' };
  }

  // ─── Cambio de estado genérico ───────────────────────────────────────────────
  @Patch(':id/estado')
  async cambiarEstado(@Param('id') id: string, @Req() req: Request, @Body() body: any) {
    const user = (req as any).user;
    return this.solicitudesService.updateEstado(id, user.sub, body.estado, body.comentario);
  }
}

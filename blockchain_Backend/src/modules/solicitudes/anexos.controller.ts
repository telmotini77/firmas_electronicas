import { Controller, Post, Param, UploadedFile, UseInterceptors, UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PrismaService } from '../../database/prisma.service';
import { JwtAuthGuard } from 'src/infrastructure/http/auth/jwt-auth.guard';
import { IpfsService } from '../ipfs/ipfs.service';

@Controller('solicitudes')
@UseGuards(JwtAuthGuard)
export class AnexosController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ipfsService: IpfsService,
  ) {}

  @Post(':id/anexos')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAnexo(
    @Param('id') solicitudId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // 1. Verificar existencia de la solicitud
    const solicitud = await this.prisma.solicitud.findUnique({ where: { id: solicitudId } });
    if (!solicitud) throw new Error('Solicitud no encontrada');

    // 2. Subir a IPFS (Fase 3)
    const cid = await this.ipfsService.uploadDocument(file.buffer, file.originalname);
    const ipfsResult = { cid, url: this.ipfsService.getDocumentUrl(cid) };

    // 3. Crear registro de Anexo
    const anexo = await this.prisma.anexo.create({
      data: {
        solicitudId,
        nombre: file.originalname,
        tipo: file.mimetype,
        url: ipfsResult.cid, // Guardamos el CID de IPFS como URL
      }
    });

    return { success: true, anexo, ipfs: ipfsResult };
  }
}

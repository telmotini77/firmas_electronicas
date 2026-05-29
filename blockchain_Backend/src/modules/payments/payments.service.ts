import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import PDFDocument = require('pdfkit');

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generatePaymentOrder(solicitudId: string, userId: string): Promise<Buffer> {
    const solicitud = await this.prisma.solicitud.findUnique({
      where: { id: solicitudId },
      include: { ciudadano: true },
    });

    if (!solicitud) {
      throw new NotFoundException('Trámite no encontrado');
    }

    if (solicitud.ciudadanoId !== userId) {
      throw new NotFoundException('No tiene permisos para generar esta orden de pago');
    }

    // Calcular el monto base por ahora fijo, o basado en tipo de trámite
    const amount = 50.0;
    const referenceCode = `GAD-${Date.now().toString().slice(-6)}-${solicitud.ciudadano.email.slice(0, 3).toUpperCase()}`;

    // Upsert la orden de pago
    await this.prisma.paymentOrder.upsert({
      where: { solicitudId },
      create: {
        solicitudId,
        referenceCode,
        amount,
        status: 'PENDING',
      },
      update: {
        referenceCode, // Si regenera, le damos un nuevo código temporalmente
        amount,
      },
    });

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const buffers: Buffer[] = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
          resolve(Buffer.concat(buffers));
        });

        // Contenido del PDF
        doc.fontSize(20).text('GAD MUNICIPAL DE CAÑAR', { align: 'center' });
        doc.moveDown();
        doc.fontSize(16).text('ORDEN DE PAGO MUNICIPAL', { align: 'center' });
        doc.moveDown(2);

        doc.fontSize(12).text(`Fecha de Emisión: ${new Date().toLocaleDateString()}`);
        doc.text(`Cédula/RUC: ${solicitud.ciudadano.name} ${solicitud.ciudadano.lastname}`);
        doc.text(`Concepto: Permiso de Construcción (Trámite: ${solicitudId})`);
        doc.moveDown();

        doc.fontSize(14).text(`Valor a Pagar: $${amount.toFixed(2)} USD`, { underline: true });
        doc.moveDown(2);

        doc.fontSize(16).text(`CÓDIGO DE CONVENIO / REFERENCIA:`, { align: 'center' });
        doc.fontSize(24).text(`${referenceCode}`, { align: 'center', characterSpacing: 5 });
        doc.moveDown(2);

        doc.fontSize(10).text('Presente este documento en cualquier ventanilla de nuestras Cooperativas aliadas o realice una transferencia referenciada usando el código superior.', { align: 'center' });

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }
}

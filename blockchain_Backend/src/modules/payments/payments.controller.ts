import { Controller, Get, Param, Res, UseGuards, Req } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from 'src/infrastructure/http/auth/jwt-auth.guard';
import type { Response, Request } from 'express';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('order/:tramiteId')
  async getPaymentOrder(
    @Param('tramiteId') tramiteId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const user = (req as any).user;
    const pdfBuffer = await this.paymentsService.generatePaymentOrder(tramiteId, user.sub);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=orden_pago_${tramiteId}.pdf`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}

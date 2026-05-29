const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('./dist/app.module');
const { PaymentsService } = require('./dist/modules/payments/payments.service');
const { PrismaService } = require('./dist/database/prisma.service');
const fs = require('fs');

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const prisma = app.get(PrismaService);
  const paymentsService = app.get(PaymentsService);

  try {
    const sol = await prisma.solicitud.findFirst({ where: { estado: 'PAGO_PENDIENTE' } });
    if (!sol) {
      console.log('No PAGO_PENDIENTE requests found');
      return;
    }
    
    console.log('Found request:', sol.id, 'Citizen:', sol.ciudadanoId);
    const pdfBuffer = await paymentsService.generatePaymentOrder(sol.id, sol.ciudadanoId);
    fs.writeFileSync('test_orden.pdf', pdfBuffer);
    console.log('PDF generated successfully, size:', pdfBuffer.length);
  } catch (error) {
    console.error('Error generating PDF:', error);
  } finally {
    await app.close();
  }
}

bootstrap();

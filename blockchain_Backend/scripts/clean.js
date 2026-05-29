const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function clean() {
  await prisma.signatureVerification.deleteMany();
  await prisma.anexo.deleteMany();
  await prisma.solicitud.deleteMany();
  console.log('Limpieza completada exitosamente.');
}

clean()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

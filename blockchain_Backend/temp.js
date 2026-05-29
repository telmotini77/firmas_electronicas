const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const solicitudes = await prisma.solicitud.findMany({
    select: { id: true, estado: true, tipoTramite: true, predio: true }
  });
  console.log("Total solicitudes en DB:", solicitudes.length);
  console.log(JSON.stringify(solicitudes, null, 2));
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });

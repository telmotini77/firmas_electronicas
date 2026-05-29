const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function main() {
  const role = await prisma.role.upsert({
    where: { name: 'FINANCIAL' },
    update: {},
    create: { name: 'FINANCIAL', description: 'Departamento Financiero' }
  });

  const hash = await bcrypt.hash('secreta123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'financiero@gad.gob.ec' },
    update: { password: hash },
    create: {
      email: 'financiero@gad.gob.ec',
      name: 'Fernando',
      lastname: 'Financiero',
      password: hash,
      direction: 'Departamento Financiero'
    }
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    update: {},
    create: { userId: user.id, roleId: role.id }
  });

  console.log('Usuario Financiero Creado Exitosamente');
}

main().finally(() => prisma.$disconnect());

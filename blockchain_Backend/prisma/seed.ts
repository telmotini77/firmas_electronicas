import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database with roles and users...');

  // 1. Roles
  const rolesData = [
    { name: 'CITIZEN', description: 'Ciudadano' },
    { name: 'SECRETARY', description: 'Secretaría del GAD' },
    { name: 'TECHNICIAN', description: 'Técnico de Planificación' },
    { name: 'DIRECTOR', description: 'Director de Planificación' },
  ];

  const roles = {};
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    });
    roles[r.name] = role;
    console.log(`Role ${r.name} ready.`);
  }

  // 2. Users
  const passwordHash = await bcrypt.hash('secreta123', 10);

  const usersData = [
    {
      email: 'ciudadano@gad.gob.ec',
      name: 'Carlos',
      lastname: 'Ciudadano',
      direction: 'Av. Principal 123',
      role: roles['CITIZEN'].id,
    },
    {
      email: 'secretaria@gad.gob.ec',
      name: 'María',
      lastname: 'Secretaría',
      direction: 'Municipio, Ventanilla 1',
      role: roles['SECRETARY'].id,
    },
    {
      email: 'tecnico@gad.gob.ec',
      name: 'Roberto',
      lastname: 'Técnico',
      direction: 'Departamento Técnico',
      role: roles['TECHNICIAN'].id,
    },
    {
      email: 'director@gad.gob.ec',
      name: 'Ana',
      lastname: 'Directora',
      direction: 'Dirección de Planificación',
      role: roles['DIRECTOR'].id,
    },
  ];

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        name: u.name,
        lastname: u.lastname,
        password: passwordHash,
        direction: u.direction,
      },
    });

    // Asignar rol
    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: u.role,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: u.role,
      },
    });
    console.log(`User ${u.email} ready with role.`);
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

/* eslint-disable */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createUserDto: CreateUserDto) {
    const { email, password, name, lastname, direction } = createUserDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new BadRequestException('El email ya está registrado');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        email,
        name,
        lastname,
        password: hashedPassword,
        direction,
      },
    });

    return this.excludePassword(user);
  }

  async findAll() {
    const users = await this.prisma.user.findMany({
      include: {
        roleAssignments: {
          include: {
            role: true,
          },
        },
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return users.map((user) => this.excludePassword(user));
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roleAssignments: {
          include: {
            role: true,
          },
        },
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return this.excludePassword(user);
  }

  async findByEmail(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        roleAssignments: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: updateUserDto,
    });

    return this.excludePassword(updatedUser);
  }

  async remove(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    await this.prisma.user.delete({ where: { id } });

    return { message: 'Usuario eliminado correctamente' };
  }

  async validatePassword(
    password: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  async getDashboardStats() {
    const totalUsers = await this.prisma.user.count();
    
    // Contar usuarios por rol
    const tecnicosCount = await this.prisma.userRole.count({
      where: { role: { name: 'TECHNICIAN' } }
    });
    
    const ciudadanosCount = await this.prisma.userRole.count({
      where: { role: { name: 'CITIZEN' } }
    });

    // Contar solicitudes agrupadas por estado
    const solicitudesGrouped = await this.prisma.solicitud.groupBy({
      by: ['estado'],
      _count: {
        estado: true,
      },
    });

    const solicitudesMap: Record<string, number> = {};
    for (const group of solicitudesGrouped) {
      if (group.estado) {
        solicitudesMap[group.estado] = group._count.estado;
      }
    }

    // Obtener las últimas 10 auditorías de firmas electrónicas reales
    const recentAudits = await this.prisma.signatureVerification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return {
      usuarios: {
        total: totalUsers,
        tecnicos: tecnicosCount,
        ciudadanos: ciudadanosCount,
      },
      solicitudes: solicitudesMap,
      auditorias: recentAudits,
    };
  }

  private excludePassword(user: any) {
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}

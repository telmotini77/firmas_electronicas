import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class SolicitudesService {
  private readonly logger = new Logger(SolicitudesService.name);

  constructor(private prisma: PrismaService) {}

  async create(citizenId: string, data: any) {
    const solicitud = await this.prisma.solicitud.create({
      data: {
        ciudadanoId: citizenId,
        tipoTramite: data.tipoTramite,
        predio: {
          ubicacion: data.ubicacion,
          direccion: data.direccion,
          area: data.area,
          descripcion: data.descripcion,
        },
        estado: 'BORRADOR',
      },
      include: {
        anexos: true,
        historial: true,
      }
    });

    await this.prisma.historialSolicitud.create({
      data: {
        solicitudId: solicitud.id,
        responsableId: citizenId,
        estadoAnterior: null,
        estadoNuevo: 'BORRADOR',
        comentario: 'Solicitud creada en borrador',
      }
    });

    return solicitud;
  }

  async findByCitizen(citizenId: string) {
    return this.prisma.solicitud.findMany({
      where: { ciudadanoId: citizenId },
      include: {
        anexos: true,
        historial: true,
        ciudadano: {
          select: { name: true, lastname: true, email: true, direction: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findAll() {
    return this.prisma.solicitud.findMany({
      include: {
        anexos: true,
        historial: true,
        paymentOrder: true,
        ciudadano: {
          select: { name: true, lastname: true, email: true, direction: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findOne(id: string) {
    const sol = await this.prisma.solicitud.findUnique({
      where: { id },
      include: {
        anexos: true,
        historial: true,
        ciudadano: {
          select: { id: true, name: true, lastname: true, email: true, direction: true }
        }
      }
    });
    if (!sol) throw new NotFoundException('Solicitud no encontrada');
    
    // El frontend espera ciudadano: { nombre, apellido, cedula }
    const formatted = {
      ...sol,
      ciudadano: {
        id: sol.ciudadano.id,
        nombre: sol.ciudadano.name,
        apellido: sol.ciudadano.lastname,
        email: sol.ciudadano.email,
        cedula: sol.ciudadano.direction,
      }
    };
    return formatted;
  }

  async updateEstado(id: string, actorId: string, nuevoEstado: string, comentario?: string) {
    const solicitud = await this.prisma.solicitud.findUnique({ where: { id } });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');

    const updated = await this.prisma.solicitud.update({
      where: { id },
      data: { estado: nuevoEstado },
    });

    await this.prisma.historialSolicitud.create({
      data: {
        solicitudId: id,
        responsableId: actorId,
        estadoAnterior: solicitud.estado,
        estadoNuevo: nuevoEstado,
        comentario: comentario || `Estado cambiado a ${nuevoEstado}`,
      }
    });

    return updated;
  }
}

/* eslint-disable */
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/database/prisma.service';
import { UsersService } from 'src/application/users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  // Registro: Crear usuario y devolver tokens
  async register(registerDto: RegisterDto) {
    const { email, password, name, lastname, direction } = registerDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new BadRequestException('El email ya está registrado');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Get the CITIZEN role
    const citizenRole = await this.prisma.role.findUnique({
      where: { name: 'CITIZEN' },
    });

    const user = await this.prisma.user.create({
      data: {
        email,
        name,
        lastname,
        password: hashedPassword,
        direction,
        ...(citizenRole && {
          roleAssignments: {
            create: {
              roleId: citizenRole.id,
            },
          },
        }),
      },
    });

    const tokens = await this.generateTokens(user.id, user.email, ['CITIZEN']);

    return {
      user: this.excludePassword(user),
      ...tokens,
    };
  }

  // Login: Validar credenciales y devolver tokens
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    const roles = user.roleAssignments?.map((ra) => ra.role.name) || ['CITIZEN'];
    const tokens = await this.generateTokens(user.id, user.email, roles);

    return {
      user: this.excludePassword(user),
      ...tokens,
    };
  }

  // Generar JWT y Refresh Token
  private async generateTokens(userId: string, email: string, roles: string[] = []) {
    const access_token = this.jwtService.sign(
      { sub: userId, email, roles },
      {
        secret: process.env.JWT_SECRET || 'your-secret-key',
        expiresIn: '15m',
      },
    );

    const refresh_token = this.jwtService.sign(
      { sub: userId },
      {
        secret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key',
        expiresIn: '7d',
      },
    );

    return { access_token, refresh_token };
  }

  // Validar Refresh Token y generar nuevo JWT
  async refreshAccessToken(refresh_token: string) {
    try {
      const payload = this.jwtService.verify(refresh_token, {
        secret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key',
      });

      const userId = payload.sub;
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          roleAssignments: {
            include: {
              role: true,
            },
          },
        },
      });

      if (!user) {
        throw new UnauthorizedException('Usuario no encontrado');
      }

      const roles = user.roleAssignments?.map((ra) => ra.role.name) || ['CITIZEN'];

      const access_token = this.jwtService.sign(
        { sub: userId, email: user.email, roles },
        {
          secret: process.env.JWT_SECRET || 'your-secret-key',
          expiresIn: '15m',
        },
      );

      return { access_token };
    } catch (error) {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  private excludePassword(user: any) {
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}

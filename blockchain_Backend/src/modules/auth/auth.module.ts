import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from 'src/infrastructure/http/auth/auth.controller';
import { AuthService } from 'src/application/auth/auth.service';
import { UsersModule } from 'src/modules/users/users.module';
import { DatabaseModule } from 'src/database/database.module';

/**
 * AuthModule — Módulo de autenticación JWT.
 *
 * Expone los endpoints POST /auth/login, /auth/register, /auth/refresh.
 * Reutiliza UsersModule para acceder al UsersService.
 */
@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET', 'your-secret-key'),
        signOptions: { expiresIn: '15m' },
      }),
      inject: [ConfigService],
    }),
    DatabaseModule,
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}

/* eslint-disable */
import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from 'src/application/auth/auth.service';
import { LoginDto } from 'src/application/auth/dto/login.dto';
import { RegisterDto } from 'src/application/auth/dto/register.dto';
import { RefreshDto } from 'src/application/auth/dto/refresh.dto';

/**
 * AuthController — Endpoints de autenticación JWT.
 *
 * POST /auth/register  → Crea usuario y retorna access + refresh token.
 * POST /auth/login     → Valida credenciales y retorna tokens.
 * POST /auth/refresh   → Renueva el access token con un refresh token válido.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    const result = await this.authService.register(registerDto);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    const result = await this.authService.login(loginDto);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() refreshDto: RefreshDto) {
    const result = await this.authService.refreshAccessToken(
      refreshDto.refresh_token,
    );
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }
}

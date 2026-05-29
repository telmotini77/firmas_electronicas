import { Controller, Get, Post, Req, UseGuards, UnauthorizedException } from '@nestjs/common';
import { TermsService } from './terms.service';
import { JwtAuthGuard } from '../infrastructure/http/auth/jwt-auth.guard';
import { Request } from 'express';

@Controller('terms')
export class TermsController {
  constructor(private readonly termsService: TermsService) {}

  @Get('current')
  getCurrentTerms() {
    return {
      version: this.termsService.getCurrentVersion(),
      content: this.termsService.getTermsContent(),
    };
  }

  @Post('accept')
  @UseGuards(JwtAuthGuard)
  async acceptTerms(@Req() req: Request) {
    const user = (req as any).user;
    if (!user || !user.sub) {
      throw new UnauthorizedException('Usuario no identificado');
    }

    const ipAddress = req.ip;
    const userAgent = req.headers['user-agent'] as string;

    const acceptance = await this.termsService.acceptTerms(user.sub, ipAddress, userAgent);
    
    return {
      success: true,
      message: 'Términos y condiciones aceptados correctamente',
      data: acceptance,
    };
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  async checkStatus(@Req() req: Request) {
    const user = (req as any).user;
    if (!user || !user.sub) {
      throw new UnauthorizedException('Usuario no identificado');
    }

    const hasAccepted = await this.termsService.hasUserAccepted(user.sub);
    const history = await this.termsService.getUserAcceptanceHistory(user.sub);
    
    return {
      success: true,
      hasAcceptedCurrentVersion: hasAccepted,
      currentVersion: this.termsService.getCurrentVersion(),
      history,
    };
  }
}

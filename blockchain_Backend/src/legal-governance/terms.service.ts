import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CURRENT_TOS_VERSION, TERMS_AND_CONDITIONS } from './terms-and-conditions';

@Injectable()
export class TermsService {
  constructor(private readonly prisma: PrismaService) {}

  getCurrentVersion(): string {
    return CURRENT_TOS_VERSION;
  }

  getTermsContent(): string {
    return TERMS_AND_CONDITIONS;
  }

  async acceptTerms(userId: string, ipAddress?: string, userAgent?: string) {
    const version = this.getCurrentVersion();
    
    return this.prisma.termsAcceptance.upsert({
      where: {
        userId_version: {
          userId,
          version,
        },
      },
      update: {
        ipAddress,
        userAgent,
        acceptedAt: new Date(),
      },
      create: {
        userId,
        version,
        ipAddress,
        userAgent,
      },
    });
  }

  async hasUserAccepted(userId: string, version?: string): Promise<boolean> {
    const checkVersion = version || this.getCurrentVersion();
    
    const acceptance = await this.prisma.termsAcceptance.findUnique({
      where: {
        userId_version: {
          userId,
          version: checkVersion,
        },
      },
    });

    return !!acceptance;
  }

  async getUserAcceptanceHistory(userId: string) {
    return this.prisma.termsAcceptance.findMany({
      where: { userId },
      orderBy: { acceptedAt: 'desc' },
    });
  }
}

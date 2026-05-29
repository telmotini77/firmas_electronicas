import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { UsersModule } from './modules/users/users.module';
import { StorageModule } from './modules/storage/storage.module';
import { SignatureVerificationModule } from './signature-verification/signature.verification.module';
import { AuthModule } from './modules/auth/auth.module';
import { IpfsModule } from './modules/ipfs/ipfs.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SolicitudesModule } from './modules/solicitudes/solicitudes.module';
import { LegalGovernanceModule } from './legal-governance/legal.governance.module';

@Module({
  imports: [
    ConfigModule.forRoot(),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: configService.get<number>('REDIS_PORT', 6379),
          password: configService.get<string>('REDIS_PASSWORD') || undefined,
        },
      }),
      inject: [ConfigService],
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '15m' },
    }),
    DatabaseModule,
    UsersModule,
    StorageModule,
    AuthModule,
    SignatureVerificationModule, // ← Pipeline de verificación de firmas y blockchain
    IpfsModule,
    PaymentsModule,
    SolicitudesModule,
    LegalGovernanceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
  exports: [JwtModule],
})
export class AppModule {}


import { Module } from '@nestjs/common';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesService } from './solicitudes.service';
import { AnexosController } from './anexos.controller';
import { DatabaseModule } from '../../database/database.module';
import { PkiValidationModule } from '../../pki-validation/pki.validation.module';
import { AuthModule } from 'src/modules/auth/auth.module';
import { SignatureVerificationModule } from '../../signature-verification/signature.verification.module';
import { BlockchainModule } from '../../blockchain/blockchain.module';
import { IpfsModule } from '../ipfs/ipfs.module';

@Module({
  imports: [DatabaseModule, PkiValidationModule, BlockchainModule, AuthModule, SignatureVerificationModule, IpfsModule],
  controllers: [SolicitudesController, AnexosController],
  providers: [SolicitudesService],
})
export class SolicitudesModule {}

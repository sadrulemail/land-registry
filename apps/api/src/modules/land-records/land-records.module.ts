import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { RegistryDocument } from '../documents/registry-document.entity';
import { ParcelsModule } from '../parcels/parcels.module';
import { PartiesModule } from '../parties/parties.module';
import { Transfer } from '../transfers/transfer.entity';
import { Encumbrance } from './encumbrance.entity';
import { LandRecordsController } from './land-records.controller';
import { LandRecordsService } from './land-records.service';
import { LandTaxPayment } from './land-tax-payment.entity';
import { Mutation } from './mutation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Mutation, LandTaxPayment, Encumbrance, RegistryDocument, Transfer]),
    AuditModule,
    ParcelsModule,
    PartiesModule,
  ],
  controllers: [LandRecordsController],
  providers: [LandRecordsService],
})
export class LandRecordsModule {}

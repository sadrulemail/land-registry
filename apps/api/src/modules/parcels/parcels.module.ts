import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { RegistryDocument } from '../documents/registry-document.entity';
import { PartiesModule } from '../parties/parties.module';
import { Transfer } from '../transfers/transfer.entity';
import { OwnershipRecord } from './ownership-record.entity';
import { Parcel } from './parcel.entity';
import { ParcelsController } from './parcels.controller';
import { ParcelsService } from './parcels.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Parcel, OwnershipRecord, RegistryDocument, Transfer]),
    AuditModule,
    PartiesModule,
  ],
  controllers: [ParcelsController],
  providers: [ParcelsService],
  exports: [ParcelsService],
})
export class ParcelsModule {}

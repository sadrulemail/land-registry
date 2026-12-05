import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env';
import { AuditModule } from '../audit/audit.module';
import { Parcel } from '../parcels/parcel.entity';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { RegistryDocument } from './registry-document.entity';
import { VerificationController } from './verification.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([RegistryDocument, Parcel]),
    AuditModule,
    // Memory storage (multer's default): the file is hashed and checked before anything touches disk.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        limits: { fileSize: config.get('MAX_UPLOAD_MB', { infer: true }) * 1024 * 1024, files: 1, fields: 5 },
      }),
    }),
  ],
  controllers: [DocumentsController, VerificationController],
  providers: [DocumentsService],
  exports: [DocumentsService],
})
export class DocumentsModule {}

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { AuthGuard } from './common/auth/auth.guard';
import { RolesGuard } from './common/auth/roles.guard';
import { type Env, validateEnv } from './config/env';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChainModule } from './modules/chain/chain.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { LandRecordsModule } from './modules/land-records/land-records.module';
import { ParcelsModule } from './modules/parcels/parcels.module';
import { PartiesModule } from './modules/parties/parties.module';
import { StorageModule } from './modules/storage/storage.module';
import { SystemModule } from './modules/system/system.module';
import { TransfersModule } from './modules/transfers/transfers.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    // The API reads its own .env first, then the repository's (run from apps/api).
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'postgres',
        url: config.get('DATABASE_URL', { infer: true }),
        autoLoadEntities: true,
        // The schema changes only through reviewed migrations (pnpm migrate).
        synchronize: false,
        migrationsRun: false,
        logging: ['error', 'warn'],
      }),
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    ChainModule,
    StorageModule,
    AuditModule,
    UsersModule,
    AuthModule,
    PartiesModule,
    ParcelsModule,
    DocumentsModule,
    TransfersModule,
    LandRecordsModule,
    SystemModule,
  ],
  providers: [
    // Guards run in this order: rate limit, then authentication, then role checks.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}

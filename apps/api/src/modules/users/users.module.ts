import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { BootstrapService } from './bootstrap.service';
import { Organization } from './organization.entity';
import { User } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Organization]), AuditModule],
  controllers: [UsersController],
  providers: [UsersService, BootstrapService],
  exports: [UsersService],
})
export class UsersModule {}

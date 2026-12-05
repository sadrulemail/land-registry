import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import type { Address } from 'viem';
import { DataSource, type FindOptionsWhere, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user';
import { Role } from '../../common/auth/role';
import { ADVISORY_LOCK, advisoryLock } from '../../common/db';
import { badRequest, conflict, notFound, unprocessable } from '../../common/http-errors';
import { type Page, toPage } from '../../common/pagination.dto';
import { hashPassword } from '../../common/password';
import { type ActorContext, SYSTEM_ACTOR } from '../../common/request-context';
import { AuditService } from '../audit/audit.service';
import { ChainService } from '../chain/chain.service';
import { SignerRegistry } from '../chain/signer-registry';
import { Organization, OrganizationKind } from './organization.entity';
import { ledgerRoleOf, roleAssignmentProblem } from './role-policy';
import { User } from './user.entity';
import type { CreateOrganizationDto, CreateUserDto, UserListQueryDto } from './users.dto';
import {
  type OrganizationView,
  toAuthUser,
  toOrganizationView,
  toUserView,
  type UserView,
} from './users.views';

/** Name of the organisation created with the first administrator. */
const FIRST_ORGANIZATION = 'Land Registry Office';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Organization) private readonly organizations: Repository<Organization>,
    private readonly dataSource: DataSource,
    private readonly signers: SignerRegistry,
    private readonly chain: ChainService,
    private readonly audit: AuditService,
  ) {}

  /** The active user behind a session, or null. Called on every authenticated request. */
  async findAuthUser(id: string): Promise<AuthUser | null> {
    if (!isUUID(id)) return null;
    const user = await this.users.findOneBy({ id, isActive: true });
    return user ? toAuthUser(user) : null;
  }

  /** For sign-in only: the one query that loads the password hash. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .innerJoinAndSelect('user.organization', 'organization')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  async recordSignIn(user: User, actor: ActorContext): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.update(User, { id: user.id }, { lastLoginAt: new Date() });
      await this.audit.record(
        manager,
        { action: 'USER_SIGNED_IN', entityType: 'USER', entityId: user.id },
        actor,
      );
    });
  }

  async list(query: UserListQueryDto): Promise<Page<UserView>> {
    const where: FindOptionsWhere<User> = {};
    if (query.role) where.role = query.role;
    if (query.organizationId) where.organizationId = query.organizationId;
    const [users, total] = await this.users.findAndCount({
      where,
      order: { name: 'ASC' },
      skip: query.skip,
      take: query.pageSize,
    });
    return toPage(users.map(toUserView), total, query);
  }

  async create(dto: CreateUserDto, actor: ActorContext): Promise<UserView> {
    const organization = await this.organizations.findOneBy({ id: dto.organizationId });
    if (!organization) throw notFound('The organisation');

    const problem = roleAssignmentProblem(dto.role, organization.kind, dto.signerKeyRef !== undefined);
    if (problem) throw unprocessable(problem.code, problem.message);

    if (await this.users.existsBy({ email: dto.email })) {
      throw conflict('EMAIL_IN_USE', 'A user with this e-mail address already exists.');
    }
    const signerAddress = dto.signerKeyRef ? await this.checkSigner(dto.signerKeyRef, dto.role) : null;
    const passwordHash = await hashPassword(dto.password);

    const user = await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(
        manager.create(User, {
          email: dto.email,
          name: dto.name,
          passwordHash,
          role: dto.role,
          organizationId: organization.id,
          signerKeyRef: dto.signerKeyRef ?? null,
          signerAddress,
        }),
      );
      await this.audit.record(
        manager,
        {
          action: 'USER_CREATED',
          entityType: 'USER',
          entityId: created.id,
          details: { role: dto.role, organizationId: organization.id, signerAddress },
        },
        actor,
      );
      return created;
    });
    return toUserView({ ...user, organization });
  }

  async setActive(id: string, isActive: boolean, actor: ActorContext): Promise<UserView> {
    if (id === actor.userId && !isActive) {
      throw unprocessable('CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account.');
    }
    const user = await this.users.findOneBy({ id });
    if (!user) throw notFound('The user');
    if (user.isActive === isActive) return toUserView(user);

    await this.dataSource.transaction(async (manager) => {
      await manager.update(User, { id }, { isActive });
      await this.audit.record(
        manager,
        { action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', entityType: 'USER', entityId: id },
        actor,
      );
    });
    return toUserView({ ...user, isActive });
  }

  async listOrganizations(): Promise<OrganizationView[]> {
    const organizations = await this.organizations.find({ order: { name: 'ASC' } });
    return organizations.map(toOrganizationView);
  }

  async createOrganization(dto: CreateOrganizationDto, actor: ActorContext): Promise<OrganizationView> {
    if (await this.organizations.existsBy({ name: dto.name })) {
      throw conflict('ORGANIZATION_EXISTS', 'An organisation with this name already exists.');
    }
    const organization = await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(manager.create(Organization, { name: dto.name, kind: dto.kind }));
      await this.audit.record(
        manager,
        {
          action: 'ORGANIZATION_CREATED',
          entityType: 'ORGANIZATION',
          entityId: created.id,
          details: { kind: dto.kind },
        },
        actor,
      );
      return created;
    });
    return toOrganizationView(organization);
  }

  /**
   * Creates the registry office and its administrator when the database has no users at all. Safe to
   * call from several instances at once. Returns true when it created them.
   */
  async ensureFirstAdmin(email: string, password: string): Promise<boolean> {
    const passwordHash = await hashPassword(password);
    return this.dataSource.transaction(async (manager) => {
      await advisoryLock(manager, ADVISORY_LOCK.bootstrap);
      if ((await manager.count(User)) > 0) return false;

      const organization =
        (await manager.findOneBy(Organization, { name: FIRST_ORGANIZATION })) ??
        (await manager.save(
          manager.create(Organization, { name: FIRST_ORGANIZATION, kind: OrganizationKind.RegistryOffice }),
        ));
      const admin = await manager.save(
        manager.create(User, {
          email: email.trim().toLowerCase(),
          name: 'Registry Administrator',
          passwordHash,
          role: Role.Admin,
          organizationId: organization.id,
          signerKeyRef: null,
          signerAddress: null,
        }),
      );
      await this.audit.record(
        manager,
        {
          action: 'ORGANIZATION_CREATED',
          entityType: 'ORGANIZATION',
          entityId: organization.id,
          details: { kind: organization.kind },
        },
        SYSTEM_ACTOR,
      );
      await this.audit.record(
        manager,
        {
          action: 'USER_CREATED',
          entityType: 'USER',
          entityId: admin.id,
          details: { role: Role.Admin, organizationId: organization.id, signerAddress: null },
        },
        SYSTEM_ACTOR,
      );
      return true;
    });
  }

  /** Resolves the key, confirms its account holds the matching ledger role and is not someone else's. */
  private async checkSigner(signerKeyRef: string, role: Role): Promise<Address> {
    const address = this.signers.addressOf(signerKeyRef);
    if (!address) {
      throw badRequest(
        'SIGNING_KEY_NOT_CONFIGURED',
        `Signing key ${signerKeyRef} is not configured on this server.`,
      );
    }
    const ledgerRole = ledgerRoleOf(role);
    if (!(await this.chain.hasLedgerRole(ledgerRole, address as Address))) {
      throw unprocessable(
        'SIGNER_LACKS_LEDGER_ROLE',
        `The account for ${signerKeyRef} does not hold the ${ledgerRole} role on the ledger. Ask the ledger administrator to grant it first.`,
      );
    }
    if (await this.users.existsBy({ signerAddress: address })) {
      throw conflict('SIGNING_KEY_IN_USE', 'Another user already signs with this key.');
    }
    return address as Address;
  }
}

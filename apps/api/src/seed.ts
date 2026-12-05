import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { Role } from './common/auth/role';
import { actorOf, type RequestContext } from './common/request-context';
import { AuditService } from './modules/audit/audit.service';
import { DocumentsService } from './modules/documents/documents.service';
import { LandUse, Parcel } from './modules/parcels/parcel.entity';
import { ParcelsService } from './modules/parcels/parcels.service';
import { PartyKind } from './modules/parties/party.entity';
import { PartiesService } from './modules/parties/parties.service';
import { TransfersService } from './modules/transfers/transfers.service';
import { OrganizationKind } from './modules/users/organization.entity';
import { User } from './modules/users/user.entity';
import { UsersService } from './modules/users/users.service';

/**
 * Loads fictional demonstration data through the same services the API uses, so every record is on the
 * ledger and in the audit log exactly as real use would leave it. Needs the chain running, the contract
 * deployed and migrations applied. Runs once: it does nothing if any parcel exists.
 */

/** Demo-only password for the seeded users; override with SEED_USER_PASSWORD. */
const DEMO_PASSWORD = process.env.SEED_USER_PASSWORD ?? 'Registry-Demo-2026';

/** A one-page PDF, so seeded documents open in any viewer. Text must be printable ASCII. */
function demoPdf(title: string, lines: readonly string[]): Buffer {
  const escape = (text: string): string => text.replace(/[\\()]/g, (char) => `\\${char}`);
  const body = [title, '', ...lines, '', 'DEMONSTRATION DOCUMENT - NOT A LEGAL INSTRUMENT'];
  const content = [
    'BT',
    '/F1 12 Tf',
    '16 TL',
    '72 740 Td',
    ...body.map((line) => `(${escape(line)}) '`),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

function pdfFile(name: string, title: string, lines: readonly string[]) {
  const buffer = demoPdf(title, lines);
  return { buffer, originalname: name, size: buffer.length };
}

async function seed(app: INestApplicationContext): Promise<void> {
  const dataSource = app.get(DataSource);
  if ((await dataSource.getRepository(Parcel).count()) > 0) {
    console.log('Parcels already exist; the seed has nothing to do.');
    return;
  }
  const users = app.get(UsersService);
  const parties = app.get(PartiesService);
  const parcels = app.get(ParcelsService);
  const documents = app.get(DocumentsService);
  const transfers = app.get(TransfersService);
  const audit = app.get(AuditService);

  const as = async (email: string): Promise<RequestContext> => {
    const user = await dataSource.getRepository(User).findOneByOrFail({ email });
    const authUser = await users.findAuthUser(user.id);
    if (!authUser) throw new Error(`Seed user ${email} is not active.`);
    return { user: authUser, requestId: `seed-${randomUUID().slice(0, 8)}`, ip: null };
  };

  // People and organisations. The administrator and registry office come from BOOTSTRAP_ADMIN_*.
  const adminUser = await dataSource.getRepository(User).findOneBy({ role: Role.Admin });
  if (!adminUser)
    throw new Error('No administrator exists. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.');
  const admin = actorOf(await as(adminUser.email));
  const office = (await users.listOrganizations()).find(
    (org) => org.kind === OrganizationKind.RegistryOffice,
  );
  if (!office) throw new Error('The registry office organisation is missing.');
  const lawFirm = await users.createOrganization(
    { name: 'Demo Law Partners LLP', kind: OrganizationKind.LawFirm },
    admin,
  );
  const estates = await users.createOrganization(
    { name: 'Demo Estates Ltd', kind: OrganizationKind.RealEstate },
    admin,
  );
  const auditors = await users.createOrganization(
    { name: 'Demo Audit & Assurance', kind: OrganizationKind.AuditFirm },
    admin,
  );

  const staff = [
    {
      email: 'registrar1@registry.test',
      name: 'Nadia Karim',
      role: Role.Registrar,
      org: office.id,
      key: 'SIGNER_KEY_REGISTRAR_1',
    },
    {
      email: 'registrar2@registry.test',
      name: 'Tomas Reyes',
      role: Role.Registrar,
      org: office.id,
      key: 'SIGNER_KEY_REGISTRAR_2',
    },
    {
      email: 'conveyancer@lawpartners.test',
      name: 'Priya Shah',
      role: Role.Conveyancer,
      org: lawFirm.id,
      key: 'SIGNER_KEY_CONVEYANCER_1',
    },
    {
      email: 'conveyancer@estates.test',
      name: 'Daniel Mensah',
      role: Role.Conveyancer,
      org: estates.id,
      key: 'SIGNER_KEY_CONVEYANCER_2',
    },
    { email: 'agent@estates.test', name: 'Leila Haddad', role: Role.Agent, org: estates.id },
    { email: 'auditor@assurance.test', name: 'Grace Liu', role: Role.Auditor, org: auditors.id },
  ];
  for (const member of staff) {
    await users.create(
      {
        email: member.email,
        name: member.name,
        password: DEMO_PASSWORD,
        role: member.role,
        organizationId: member.org,
        signerKeyRef: member.key,
      },
      admin,
    );
  }

  const registrar = await as('registrar1@registry.test');
  const conveyancer = await as('conveyancer@lawpartners.test');
  const estatesConveyancer = await as('conveyancer@estates.test');

  // Parties: fictional owners.
  const amina = await parties.create(
    { kind: PartyKind.Person, displayName: 'Amina Rahman', contactEmail: 'amina.rahman@example.test' },
    conveyancer,
  );
  const sofia = await parties.create(
    { kind: PartyKind.Person, displayName: 'Sofia Alvarez', contactEmail: 'sofia.alvarez@example.test' },
    conveyancer,
  );
  const oliver = await parties.create({ kind: PartyKind.Person, displayName: 'Oliver Bennett' }, registrar);
  const greenfield = await parties.create(
    {
      kind: PartyKind.Company,
      displayName: 'Greenfield Holdings Ltd',
      contactEmail: 'legal@greenfield.test',
    },
    estatesConveyancer,
  );
  const harbourside = await parties.create(
    { kind: PartyKind.Trust, displayName: 'Harbourside Housing Trust' },
    estatesConveyancer,
  );

  // Parcels, back-filled with the dates their current titles began.
  const orchard = await parcels.register(
    {
      jurisdiction: 'DM-NORTH',
      titleNumber: 'NT-10452',
      address: '14 Orchard Lane, Northfield',
      areaSqM: 412.5,
      landUse: LandUse.Residential,
      ownerPartyId: amina.id,
      ownedSince: '2014-03-12',
    },
    registrar,
  );
  const tradePark = await parcels.register(
    {
      jurisdiction: 'DM-NORTH',
      titleNumber: 'NT-22817',
      address: 'Unit 3, Riverside Trade Park, Northfield',
      areaSqM: 1820,
      landUse: LandUse.Commercial,
      ownerPartyId: greenfield.id,
      ownedSince: '2019-08-01',
    },
    registrar,
  );
  const farm = await parcels.register(
    {
      jurisdiction: 'DM-SOUTH',
      titleNumber: 'ST-00931',
      address: 'Hollow Farm, South Vale',
      areaSqM: 48_500,
      landUse: LandUse.Agricultural,
      ownerPartyId: oliver.id,
      ownedSince: '2008-05-20',
    },
    registrar,
  );

  // Documents.
  await documents.upload(
    orchard.id,
    pdfFile('NT-10452 boundary survey.pdf', 'Boundary survey - title NT-10452', [
      '14 Orchard Lane, Northfield',
      'Surveyed area: 412.50 square metres',
    ]),
    { docType: 'SURVEY', description: 'Boundary survey filed with the original registration.' },
    registrar,
  );
  const orchardDeed = await documents.upload(
    orchard.id,
    pdfFile('NT-10452 transfer deed 2021.pdf', 'Transfer deed - title NT-10452', [
      'Transferor: Amina Rahman',
      'Transferee: Sofia Alvarez',
      'Completion: 30 June 2021',
    ]),
    { docType: 'DEED', description: 'Executed transfer deed.' },
    conveyancer,
  );
  const tradeParkDeed = await documents.upload(
    tradePark.id,
    pdfFile('NT-22817 sale deed.pdf', 'Transfer deed - title NT-22817', [
      'Transferor: Greenfield Holdings Ltd',
      'Transferee: Harbourside Housing Trust',
      'Completion: 28 November 2026',
    ]),
    { docType: 'DEED', description: 'Sale to the housing trust, awaiting registry approval.' },
    estatesConveyancer,
  );
  await documents.upload(
    farm.id,
    pdfFile('ST-00931 mortgage charge.pdf', 'Mortgage charge - title ST-00931', [
      'Borrower: Oliver Bennett',
      'Charge registered against the whole title',
    ]),
    { docType: 'MORTGAGE' },
    conveyancer,
  );

  // One completed transfer (history) and one awaiting approval.
  const sale = await transfers.initiate(
    {
      parcelId: orchard.id,
      toPartyId: sofia.id,
      deedDocumentId: orchardDeed.id,
      completionDate: '2021-06-30',
      consideration: 385_000,
      currency: 'USD',
    },
    conveyancer,
  );
  await transfers.approve(sale.id, registrar);
  await transfers.initiate(
    {
      parcelId: tradePark.id,
      toPartyId: harbourside.id,
      deedDocumentId: tradeParkDeed.id,
      completionDate: '2026-11-28',
      consideration: 2_150_000,
      currency: 'USD',
    },
    estatesConveyancer,
  );

  const checkpoint = await audit.recordCheckpoint(registrar);

  console.log('\nSeeded 3 parcels, 4 documents, 2 transfers (1 completed, 1 pending).');
  console.log(`Audit log anchored on the ledger at entry ${checkpoint.entrySeq}.`);
  console.log('\nDemo sign-ins (password: SEED_USER_PASSWORD, default in .env.example):');
  for (const member of staff) console.log(`  ${member.role.padEnd(12)} ${member.email}`);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed a production environment.');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    await seed(app);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { Role } from './common/auth/role';
import { actorOf, type RequestContext } from './common/request-context';
import { validationMessages } from './common/validation';
import { AuditService } from './modules/audit/audit.service';
import { UploadDocumentDto } from './modules/documents/documents.dto';
import { DocumentsService } from './modules/documents/documents.service';
import { EncumbranceKind } from './modules/land-records/land-record-status';
import {
  ApplyMutationDto,
  ApproveMutationDto,
  RecordEncumbranceDto,
  RecordLandTaxDto,
  ReleaseEncumbranceDto,
} from './modules/land-records/land-records.dto';
import { LandRecordsService } from './modules/land-records/land-records.service';
import { LandUse, Parcel } from './modules/parcels/parcel.entity';
import { RegisterParcelDto } from './modules/parcels/parcels.dto';
import { ParcelsService } from './modules/parcels/parcels.service';
import { CreatePartyDto } from './modules/parties/parties.dto';
import { PartiesService } from './modules/parties/parties.service';
import { GuardianRelation, PartyIdType, PartyKind } from './modules/parties/party.entity';
import { InstrumentType } from './modules/transfers/transfer.entity';
import { InitiateTransferDto } from './modules/transfers/transfers.dto';
import { TransfersService } from './modules/transfers/transfers.service';
import { OrganizationKind } from './modules/users/organization.entity';
import { User } from './modules/users/user.entity';
import { UsersService } from './modules/users/users.service';

/**
 * Loads fictional demonstration data through the same services the API uses, so every record is on the
 * ledger and in the audit log exactly as real use would leave it. Every request body is first validated
 * and normalised exactly as the API's ValidationPipe would, so the seed cannot store what a client could not.
 * Needs the chain running, the contract deployed and migrations applied. Runs once: it does nothing if any
 * parcel exists.
 *
 * District and upazila names are real so the forms and filters can be tried with them; every mouza, JL, dag,
 * khatian, deed, case and receipt number, every person and every identity number is invented.
 */

/** Demo-only password for the seeded users; override with SEED_USER_PASSWORD. */
const DEMO_PASSWORD = process.env.SEED_USER_PASSWORD ?? 'Registry-Demo-2026';

/** Validates and transforms a request body the way the API's global ValidationPipe does. */
async function body<T extends object>(type: ClassConstructor<T>, plain: Record<string, unknown>): Promise<T> {
  const instance = plainToInstance(type, plain);
  const errors = await validate(instance, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length > 0) {
    throw new Error(`Seed data for ${type.name} is invalid: ${validationMessages(errors).join('; ')}`);
  }
  return instance;
}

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
  const records = app.get(LandRecordsService);
  const audit = app.get(AuditService);

  const as = async (email: string): Promise<RequestContext> => {
    const user = await dataSource.getRepository(User).findOneByOrFail({ email });
    const authUser = await users.findAuthUser(user.id);
    if (!authUser) throw new Error(`Seed user ${email} is not active.`);
    return { user: authUser, requestId: `seed-${randomUUID().slice(0, 8)}`, ip: null };
  };
  const upload = async (
    parcelId: string,
    docType: string,
    file: ReturnType<typeof pdfFile>,
    description: string,
    context: RequestContext,
  ) => documents.upload(parcelId, file, await body(UploadDocumentDto, { docType, description }), context);

  // Staff and organisations. The administrator and registry office come from BOOTSTRAP_ADMIN_*.
  const adminUser = await dataSource.getRepository(User).findOneBy({ role: Role.Admin });
  if (!adminUser)
    throw new Error('No administrator exists. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.');
  const admin = actorOf(await as(adminUser.email));
  const office = (await users.listOrganizations()).find(
    (org) => org.kind === OrganizationKind.RegistryOffice,
  );
  if (!office) throw new Error('The registry office organisation is missing.');
  const lawFirm = await users.createOrganization(
    { name: 'Demo Law Chambers', kind: OrganizationKind.LawFirm },
    admin,
  );
  const developer = await users.createOrganization(
    { name: 'Demo Properties Ltd', kind: OrganizationKind.RealEstate },
    admin,
  );
  const auditors = await users.createOrganization(
    { name: 'Demo Audit & Assurance', kind: OrganizationKind.AuditFirm },
    admin,
  );

  const staff = [
    {
      email: 'registrar1@registry.test',
      name: 'Nusrat Jahan',
      role: Role.Registrar,
      org: office.id,
      key: 'SIGNER_KEY_REGISTRAR_1',
    },
    {
      email: 'registrar2@registry.test',
      name: 'Tanvir Hasan',
      role: Role.Registrar,
      org: office.id,
      key: 'SIGNER_KEY_REGISTRAR_2',
    },
    {
      email: 'conveyancer@lawpartners.test',
      name: 'Farhana Haque',
      role: Role.Conveyancer,
      org: lawFirm.id,
      key: 'SIGNER_KEY_CONVEYANCER_1',
    },
    {
      email: 'conveyancer@estates.test',
      name: 'Rafiqul Islam',
      role: Role.Conveyancer,
      org: developer.id,
      key: 'SIGNER_KEY_CONVEYANCER_2',
    },
    { email: 'agent@estates.test', name: 'Mahmudul Alam', role: Role.Agent, org: developer.id },
    { email: 'auditor@assurance.test', name: 'Shirin Sultana', role: Role.Auditor, org: auditors.id },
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
  const developerConveyancer = await as('conveyancer@estates.test');

  // Parties. Identity numbers are invented and only shaped like real ones.
  const amina = await parties.create(
    await body(CreatePartyDto, {
      kind: PartyKind.Person,
      displayName: 'Amina Rahman',
      nameBn: 'আমিনা রহমান',
      guardianName: 'Abdur Rahman',
      guardianRelation: GuardianRelation.Father,
      idType: PartyIdType.Nid,
      idNumber: '9900000001',
      postalAddress: 'Holding 14, Shimultola Road, Savar, Dhaka',
    }),
    conveyancer,
  );
  const sumaiya = await parties.create(
    await body(CreatePartyDto, {
      kind: PartyKind.Person,
      displayName: 'Sumaiya Akter',
      nameBn: 'সুমাইয়া আক্তার',
      guardianName: 'Mizanur Rahman',
      guardianRelation: GuardianRelation.Husband,
      idType: PartyIdType.Nid,
      // Bangla digits, as a client might send them: stored as ASCII.
      idNumber: '৯৯০০০০০০০২',
      contactEmail: 'sumaiya.akter@example.test',
    }),
    conveyancer,
  );
  const karim = await parties.create(
    await body(CreatePartyDto, {
      kind: PartyKind.Person,
      displayName: 'Abdul Karim',
      nameBn: 'আব্দুল করিম',
      guardianName: 'Hasan Ali',
      guardianRelation: GuardianRelation.Father,
      idType: PartyIdType.Nid,
      idNumber: '9900000000003',
      postalAddress: 'Village Paschim Kanchanpur, Shibganj, Bogura',
    }),
    registrar,
  );
  const shapla = await parties.create(
    await body(CreatePartyDto, {
      kind: PartyKind.Company,
      displayName: 'Shapla Demo Holdings Ltd',
      nameBn: 'শাপলা ডেমো হোল্ডিংস লিমিটেড',
      idType: PartyIdType.CompanyRegistration,
      idNumber: 'C-118204/2014',
      contactEmail: 'legal@shapla-holdings.test',
    }),
    developerConveyancer,
  );
  const housingTrust = await parties.create(
    await body(CreatePartyDto, {
      kind: PartyKind.Trust,
      displayName: 'Shitalakshya Housing Trust',
      nameBn: 'শীতলক্ষ্যা হাউজিং ট্রাস্ট',
    }),
    developerConveyancer,
  );

  // Parcels, back-filled with the dates their current titles began.
  const savar = await parcels.register(
    await body(RegisterParcelDto, {
      districtCode: 'BD-13',
      upazila: 'Savar',
      mouza: 'Shimultola',
      jlNumber: 56,
      surveyType: 'RS',
      dagNumber: '1234',
      khatianNumber: '512',
      address: 'Holding 14, Shimultola Road, Savar, Dhaka',
      areaDecimals: 5,
      landUse: LandUse.Residential,
      landClass: 'Bhiti',
      ownerPartyId: amina.id,
      ownedSince: '2014-03-12',
    }),
    registrar,
  );
  const gazipur = await parcels.register(
    await body(RegisterParcelDto, {
      districtCode: 'BD-18',
      upazila: 'Gazipur Sadar',
      mouza: 'Bhurulia',
      jlNumber: 48,
      surveyType: 'BS',
      dagNumber: '3307',
      khatianNumber: '1186',
      address: 'Plot 7, Bhurulia Road, Gazipur Sadar, Gazipur',
      areaDecimals: 33,
      landUse: LandUse.Commercial,
      ownerPartyId: shapla.id,
      ownedSince: '2019-08-01',
    }),
    registrar,
  );
  const bogura = await parcels.register(
    await body(RegisterParcelDto, {
      districtCode: 'BD-03',
      upazila: 'Shibganj',
      mouza: 'Paschim Kanchanpur',
      jlNumber: 112,
      surveyType: 'RS',
      // A sub-dag, as written in the khatian.
      dagNumber: '845/1',
      khatianNumber: '307',
      address: 'Paschim Kanchanpur, Shibganj, Bogura',
      areaDecimals: 150,
      landUse: LandUse.Agricultural,
      landClass: 'Nal',
      ownerPartyId: karim.id,
      ownedSince: '2008-05-20',
    }),
    registrar,
  );

  // Savar: a mortgage paid off, a registered sale, the buyer's mutation and two years of land tax.
  await upload(
    savar.id,
    'KHATIAN',
    pdfFile('RS khatian 512 Shimultola.pdf', 'Certified copy - RS khatian 512', [
      'Mouza Shimultola, JL 56, Savar, Dhaka',
      'Dag 1234: 5 decimals, bhiti',
      'Recorded owner: Amina Rahman',
    ]),
    'Certified copy of the RS khatian before the sale.',
    registrar,
  );
  const oldMortgage = await upload(
    savar.id,
    'MORTGAGE',
    pdfFile('Mortgage deed 2016 Shimultola.pdf', 'Mortgage deed - RS dag 1234', [
      'Mortgagor: Amina Rahman',
      'Mortgagee: Demo Cooperative Bank Ltd, Savar Branch',
      'Loan LN-2016-0215',
    ]),
    'House-building loan secured on the plot.',
    conveyancer,
  );
  const redemption = await upload(
    savar.id,
    'DISCHARGE',
    pdfFile('Redemption deed 2020 Shimultola.pdf', 'Redemption deed - RS dag 1234', [
      'Loan LN-2016-0215 repaid in full',
      'Mortgage released on 30 December 2020',
    ]),
    'Bank release after the loan was repaid.',
    conveyancer,
  );
  const mortgage2016 = await records.recordEncumbrance(
    savar.id,
    await body(RecordEncumbranceDto, {
      kind: EncumbranceKind.Mortgage,
      reference: 'LN-2016-0215',
      authority: 'Demo Cooperative Bank Ltd, Savar Branch',
      details: 'House-building loan secured on the whole dag.',
      effectiveFrom: '2016-05-10',
      documentId: oldMortgage.id,
    }),
    registrar,
  );
  await records.releaseEncumbrance(
    mortgage2016.id,
    await body(ReleaseEncumbranceDto, {
      releasedOn: '2020-12-30',
      releaseReference: 'RD-2020-1187',
      releaseDocumentId: redemption.id,
    }),
    registrar,
  );
  const saleDeed = await upload(
    savar.id,
    'DEED',
    pdfFile('Sale deed 4521 of 2021 Savar.pdf', 'Sale deed (saf-kabala) no. 4521 of 2021', [
      'Sub-Registry Office, Savar',
      'Seller: Amina Rahman',
      'Buyer: Sumaiya Akter',
      'RS dag 1234, 5 decimals, consideration Tk 38,50,000',
    ]),
    'Registered sale deed.',
    conveyancer,
  );
  const sale = await transfers.initiate(
    await body(InitiateTransferDto, {
      parcelId: savar.id,
      toPartyId: sumaiya.id,
      deedDocumentId: saleDeed.id,
      instrumentType: InstrumentType.Sale,
      instrumentNumber: '4521',
      instrumentYear: 2021,
      issuingOffice: 'Sub-Registry Office, Savar',
      completionDate: '2021-06-30',
      consideration: 3_850_000,
      currency: 'BDT',
    }),
    conveyancer,
  );
  await transfers.approve(sale.id, registrar);
  const mutation = await records.applyMutation(
    savar.id,
    await body(ApplyMutationDto, {
      caseNumber: '1873/IX-I/2021-22',
      office: 'AC (Land) Office, Savar',
      appliedOn: '2021-08-02',
    }),
    conveyancer,
  );
  await records.approveMutation(
    mutation.id,
    await body(ApproveMutationDto, {
      decidedOn: '2021-10-14',
      newKhatianNumber: '2210',
      dcrNumber: '0458',
      note: 'Khatian 2210 opened in the name of the buyer.',
    }),
    registrar,
  );
  await upload(
    savar.id,
    'KHATIAN',
    pdfFile('Mutated khatian 2210 Shimultola.pdf', 'Certified copy - khatian 2210', [
      'Mouza Shimultola, JL 56, Savar, Dhaka',
      'Dag 1234: 5 decimals',
      'Recorded owner: Sumaiya Akter (by mutation case 1873/IX-I/2021-22)',
    ]),
    'Khatian opened by the mutation.',
    registrar,
  );
  await records.recordLandTax(
    savar.id,
    await body(RecordLandTaxDto, {
      fiscalYear: 2025,
      amount: 450,
      receiptNumber: '2508204512',
      paidOn: '2025-08-20',
    }),
    conveyancer,
  );
  const receipt = await upload(
    savar.id,
    'LAND_TAX_RECEIPT',
    pdfFile('Land tax receipt 2026-27 Shimultola.pdf', 'Land development tax receipt (dakhila)', [
      'Holding: khatian 2210, Mouza Shimultola',
      'Fiscal year 2026-27, Tk 450',
    ]),
    'Online dakhila for 2026-27.',
    conveyancer,
  );
  await records.recordLandTax(
    savar.id,
    await body(RecordLandTaxDto, {
      fiscalYear: 2026,
      amount: 450,
      receiptNumber: '2607184477',
      paidOn: '2026-07-18',
      documentId: receipt.id,
    }),
    conveyancer,
  );

  // Gazipur: land tax paid last year only, and a sale awaiting registry approval.
  await upload(
    gazipur.id,
    'KHATIAN',
    pdfFile('BS khatian 1186 Bhurulia.pdf', 'Certified copy - BS khatian 1186', [
      'Mouza Bhurulia, JL 48, Gazipur Sadar, Gazipur',
      'Dag 3307: 33 decimals',
      'Recorded owner: Shapla Demo Holdings Ltd',
    ]),
    'Certified copy of the BS khatian.',
    developerConveyancer,
  );
  await records.recordLandTax(
    gazipur.id,
    await body(RecordLandTaxDto, {
      fiscalYear: 2025,
      amount: 12_400,
      receiptNumber: '2509101186',
      paidOn: '2025-09-10',
    }),
    developerConveyancer,
  );
  const gazipurDeed = await upload(
    gazipur.id,
    'DEED',
    pdfFile('Sale deed 7810 of 2026 Gazipur.pdf', 'Sale deed (saf-kabala) no. 7810 of 2026', [
      'Sub-Registry Office, Gazipur Sadar',
      'Seller: Shapla Demo Holdings Ltd',
      'Buyer: Shitalakshya Housing Trust',
      'BS dag 3307, 33 decimals, consideration Tk 2,15,00,000',
    ]),
    'Registered sale deed, awaiting registry approval.',
    developerConveyancer,
  );
  await transfers.initiate(
    await body(InitiateTransferDto, {
      parcelId: gazipur.id,
      toPartyId: housingTrust.id,
      deedDocumentId: gazipurDeed.id,
      instrumentType: InstrumentType.Sale,
      instrumentNumber: '7810',
      instrumentYear: 2026,
      issuingOffice: 'Sub-Registry Office, Gazipur Sadar',
      completionDate: '2026-11-28',
      consideration: 21_500_000,
      currency: 'BDT',
    }),
    developerConveyancer,
  );

  // Bogura: exempt agricultural holding under a crop loan that blocks any transfer.
  await upload(
    bogura.id,
    'KHATIAN',
    pdfFile('RS khatian 307 Paschim Kanchanpur.pdf', 'Certified copy - RS khatian 307', [
      'Mouza Paschim Kanchanpur, JL 112, Shibganj, Bogura',
      'Dag 845/1: 150 decimals, nal',
      'Recorded owner: Abdul Karim',
    ]),
    'Certified copy of the RS khatian.',
    registrar,
  );
  for (const [fiscalYear, paidOn] of [
    [2024, '2024-07-15'],
    [2025, '2025-07-20'],
    [2026, '2026-07-22'],
  ] as const) {
    await records.recordLandTax(
      bogura.id,
      await body(RecordLandTaxDto, { fiscalYear, amount: 0, exempt: true, paidOn }),
      registrar,
    );
  }
  const cropLoan = await upload(
    bogura.id,
    'MORTGAGE',
    pdfFile('Mortgage deed 2023 Paschim Kanchanpur.pdf', 'Mortgage deed - RS dag 845/1', [
      'Mortgagor: Abdul Karim',
      'Mortgagee: Demo Cooperative Bank Ltd, Shibganj Branch',
      'Loan LN-2023-0417',
    ]),
    'Crop loan secured on the plot.',
    conveyancer,
  );
  await records.recordEncumbrance(
    bogura.id,
    await body(RecordEncumbranceDto, {
      kind: EncumbranceKind.Mortgage,
      reference: 'LN-2023-0417',
      authority: 'Demo Cooperative Bank Ltd, Shibganj Branch',
      details: 'Crop loan secured on the whole dag.',
      effectiveFrom: '2023-02-14',
      documentId: cropLoan.id,
    }),
    registrar,
  );

  const checkpoint = await audit.recordCheckpoint(registrar);

  console.log('\nSeeded 3 parcels (Savar, Gazipur Sadar, Shibganj), 10 documents, 2 transfers (1 completed,');
  console.log('1 pending), 1 approved mutation, 6 land tax records and 2 mortgages (1 released, 1 active).');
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

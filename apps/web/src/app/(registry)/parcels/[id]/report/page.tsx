import {
  CircleCheck,
  CircleX,
  Landmark,
  ListChecks,
  Lock,
  ScrollText,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { LegalNotice } from '@/components/legal-notice';
import { PrintButton } from '@/components/print-button';
import {
  Alert,
  Badge,
  type BadgeTone,
  Card,
  CardBody,
  CardHeader,
  DetailList,
  EmptyState,
  PageHeader,
  Table,
  Td,
  Th,
  linkClass,
} from '@/components/ui';
import { findingText, partyName } from '@/lib/i18n/dictionaries';
import { getI18n } from '@/lib/i18n/server';
import { isUuid } from '@/lib/navigation';
import { districtName, plotPlace, plotTitle } from '@/lib/plot';
import { apiGet } from '@/lib/server-api';
import type { DueDiligenceReport, DueDiligenceVerdict, FindingSeverity } from '@/lib/types';
import { LAND_TAX_TONES } from '../land-records';

/** One fetch per request, shared by the page and its metadata. The API limits how often reports run. */
const getReport = cache(async (id: string) => {
  if (!isUuid(id)) notFound();
  return apiGet<DueDiligenceReport>(`/parcels/${id}/report`);
});

export async function generateMetadata({ params }: PageProps<'/parcels/[id]/report'>): Promise<Metadata> {
  const report = await getReport((await params).id);
  const { t, f } = await getI18n();
  return { title: t.report.metaTitle(plotTitle(report.parcel, t, f)) };
}

const VERDICT_TONES: Record<DueDiligenceVerdict, 'success' | 'warning' | 'error'> = {
  CLEAR: 'success',
  REVIEW: 'warning',
  BLOCKED: 'error',
};

const SEVERITY_TONES: Record<FindingSeverity, BadgeTone> = {
  BLOCKER: 'red',
  WARNING: 'amber',
  INFO: 'blue',
};

const printable = 'print:break-inside-avoid print:shadow-none';

export default async function ParcelReportPage({ params }: PageProps<'/parcels/[id]/report'>) {
  const { id } = await params;
  const [report, { t, f, locale }] = await Promise.all([getReport(id), getI18n()]);
  const { parcel, owner, landTax, integrity } = report;
  const activeEncumbrances = report.encumbrances.filter((encumbrance) => encumbrance.active);
  const latestMutation = report.mutations[0];

  return (
    <>
      <PageHeader
        back={{ href: `/parcels/${parcel.id}`, label: plotTitle(parcel, t, f) }}
        eyebrow={`${plotTitle(parcel, t, f)} · ${districtName(parcel.districtCode, locale)}`}
        title={t.report.title}
        description={
          <>
            <p>{t.report.description}</p>
            <p className="mt-1 text-stone-500">
              {t.report.generated(f.dateTime(report.generatedAt), f.banglaDate(report.generatedAt))}
            </p>
          </>
        }
        actions={<PrintButton />}
      />

      <div className="space-y-6">
        <Alert
          tone={VERDICT_TONES[report.verdict]}
          title={`${t.report.verdict}: ${t.enums.verdict[report.verdict]}`}
          className={printable}
        >
          {t.report.verdictText[report.verdict]}
        </Alert>

        <Card className={printable}>
          <CardHeader icon={ListChecks} title={t.report.findingsTitle} />
          {report.findings.length === 0 ? (
            <CardBody className="text-sm text-stone-600">{t.report.noFindings}</CardBody>
          ) : (
            <ul className="divide-y divide-stone-100">
              {report.findings.map((finding) => (
                <li key={finding.code} className="flex items-start gap-3 px-5 py-3 text-sm">
                  <Badge tone={SEVERITY_TONES[finding.severity]} className="mt-0.5 shrink-0">
                    {t.enums.findingSeverity[finding.severity]}
                  </Badge>
                  <span className="text-stone-800">{findingText(t, finding)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2 print:grid-cols-2">
          <Card className={printable}>
            <CardHeader icon={Landmark} title={t.report.plotTitle} description={plotPlace(parcel, t, f)} />
            <DetailList
              items={[
                {
                  label: t.plot.district,
                  value: `${districtName(parcel.districtCode, locale)} (${parcel.districtCode})`,
                },
                { label: t.plot.upazila, value: parcel.upazila },
                { label: t.plot.mouzaLabel, value: parcel.mouza },
                { label: t.plot.jlNumber, value: f.digits(parcel.jlNumber) },
                { label: t.plot.survey, value: t.enums.survey[parcel.surveyType] },
                { label: t.plot.dagNumber, value: f.digits(parcel.dagNumber) },
                { label: t.plot.khatianNumber, value: f.digits(parcel.khatianNumber) },
                { label: t.plot.area, value: f.area(parcel.areaDecimals) },
                { label: t.plot.landUse, value: t.enums.landUse[parcel.landUse] },
                { label: t.plot.landClass, value: parcel.landClass ?? '—' },
                { label: t.plot.address, value: parcel.address },
                {
                  label: t.plot.plotKey,
                  value: <span className="font-mono text-xs [overflow-wrap:anywhere]">{parcel.plotKey}</span>,
                },
              ]}
            />
          </Card>

          <Card className={printable}>
            <CardHeader icon={UserRound} title={t.report.ownerTitle} />
            <DetailList
              items={[
                {
                  label: t.parcel.owner,
                  value: (
                    <Link href={`/parties/${owner.id}`} className={linkClass}>
                      {partyName(owner, locale)}
                    </Link>
                  ),
                  // Both names belong in a title search: the deed's English one and the khatian's Bangla one.
                  hint:
                    locale === 'bn'
                      ? owner.nameBn
                        ? owner.displayName
                        : undefined
                      : (owner.nameBn ?? undefined),
                },
                { label: t.parcel.kind, value: t.enums.partyKind[owner.kind] },
                {
                  label: t.report.guardian,
                  value:
                    owner.guardianName && owner.guardianRelation
                      ? `${t.enums.guardianRelation[owner.guardianRelation]}: ${owner.guardianName}`
                      : '—',
                },
                {
                  label: t.report.identity,
                  value:
                    owner.idType && owner.idNumber
                      ? `${t.enums.idType[owner.idType]}: ${f.digits(owner.idNumber)}`
                      : '—',
                },
                { label: t.plot.ownedSince, value: f.date(parcel.ownedSince) },
                {
                  label: t.landRecords.mutationTitle,
                  value: (
                    <Badge tone={parcel.records.mutation === 'UP_TO_DATE' ? 'green' : 'amber'}>
                      {t.enums.mutationState[parcel.records.mutation]}
                    </Badge>
                  ),
                  hint: latestMutation
                    ? `${t.landRecords.caseNumber}: ${f.digits(latestMutation.caseNumber)} · ${t.enums.mutationStatus[latestMutation.status]}`
                    : undefined,
                },
                {
                  label: t.landRecords.landTaxTitle,
                  value: (
                    <Badge tone={LAND_TAX_TONES[landTax.status.state]}>
                      {t.enums.landTaxState[landTax.status.state]}
                    </Badge>
                  ),
                  hint:
                    landTax.status.latestPaidFiscalYear === null
                      ? undefined
                      : `${t.landRecords.latestPaid}: ${f.fiscalYear(landTax.status.latestPaidFiscalYear)}`,
                },
              ]}
            />
          </Card>
        </div>

        <Card className={printable}>
          <CardHeader icon={ScrollText} title={t.report.chainTitle} description={t.report.chainDescription} />
          {report.chainOfTitle.length === 0 ? (
            <EmptyState icon={ScrollText} title={t.parcel.noHistory} />
          ) : (
            <Table caption={t.report.chainTitle} minWidth="min-w-[640px]">
              <thead>
                <tr>
                  <Th>{t.report.colOwner}</Th>
                  <Th>{t.report.colPeriod}</Th>
                  <Th>{t.report.colInstrument}</Th>
                  <Th className="text-right">{t.report.colConsideration}</Th>
                </tr>
              </thead>
              <tbody>
                {report.chainOfTitle.map((entry, index) => {
                  const transfer = entry.transfer;
                  return (
                    <tr key={`${entry.party.id}-${index}`}>
                      <Td className="font-medium text-stone-900">
                        {partyName(entry.party, locale)}
                        {entry.party.erased && <Badge className="ml-2">{t.common.personalDataErased}</Badge>}
                      </Td>
                      <Td className="whitespace-nowrap text-stone-700">
                        {f.date(entry.effectiveFrom)} –{' '}
                        {entry.effectiveTo ? f.date(entry.effectiveTo) : t.common.present}
                      </Td>
                      <Td className="text-stone-700">
                        {transfer ? (
                          <>
                            <Link href={`/transfers/${transfer.id}`} className={linkClass}>
                              {t.enums.instrumentType[transfer.instrumentType]}
                            </Link>
                            {transfer.instrumentNumber &&
                              transfer.instrumentYear &&
                              transfer.issuingOffice && (
                                <p className="text-xs text-stone-500">
                                  {t.report.instrumentReference(
                                    f.digits(transfer.instrumentNumber),
                                    f.digits(transfer.instrumentYear),
                                    transfer.issuingOffice,
                                  )}
                                </p>
                              )}
                          </>
                        ) : (
                          t.parcel.firstRegistration
                        )}
                      </Td>
                      <Td className="text-right whitespace-nowrap text-stone-700 tabular-nums">
                        {transfer ? f.money(transfer.consideration, transfer.currency) : '—'}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2 print:grid-cols-2">
          <Card className={printable}>
            <CardHeader icon={Lock} title={t.landRecords.encumbrancesTitle} />
            {activeEncumbrances.length === 0 ? (
              <CardBody className="text-sm text-stone-600">{t.landRecords.noEncumbrances}</CardBody>
            ) : (
              <ul className="divide-y divide-stone-100">
                {activeEncumbrances.map((encumbrance) => (
                  <li key={encumbrance.id} className="px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-stone-900">
                        {t.enums.encumbranceKind[encumbrance.kind]}
                      </span>
                      {encumbrance.blocksTransfer && <Badge tone="red">{t.landRecords.blocksTransfer}</Badge>}
                    </div>
                    <p className="text-stone-600">
                      {encumbrance.authority} · {f.digits(encumbrance.reference)} ·{' '}
                      {t.landRecords.since(f.date(encumbrance.effectiveFrom))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className={printable}>
            <CardHeader icon={ShieldCheck} title={t.report.integrityTitle} />
            <CardBody className="space-y-2 text-sm">
              {integrity.ok ? (
                <p className="flex gap-2 text-emerald-800">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {t.report.integrityOk(f.count(integrity.blockNumber), f.count(integrity.documentsChecked))}
                </p>
              ) : (
                <>
                  {integrity.failedChecks.length > 0 && (
                    <p className="flex gap-2 text-red-800">
                      <CircleX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {t.report.integrityFailed(
                        integrity.failedChecks.length,
                        f.count(integrity.failedChecks.length),
                      )}
                    </p>
                  )}
                  {integrity.documentsFailed > 0 && (
                    <p className="flex gap-2 text-red-800">
                      <CircleX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {t.report.documentsFailed(
                        integrity.documentsFailed,
                        f.count(integrity.documentsFailed),
                      )}
                    </p>
                  )}
                </>
              )}
            </CardBody>
          </Card>
        </div>

        <p className="text-xs leading-relaxed text-stone-500">{t.report.disclaimer}</p>
        <LegalNotice />
      </div>
    </>
  );
}

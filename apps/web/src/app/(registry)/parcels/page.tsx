import { DISTRICT_CODES, SURVEY_TYPES, type SurveyType } from '@landreg/contracts';
import { LandPlot, Plus, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { getI18n } from '@/lib/i18n/server';
import { firstParam, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { partyName } from '@/lib/i18n/dictionaries';
import { districtName, districtsByDivision, plotTitle } from '@/lib/plot';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.parcels.title };
}

const PAGE_SIZE = 20;

const isSurveyType = (value: string | undefined): value is SurveyType =>
  (SURVEY_TYPES as readonly string[]).includes(value ?? '');

export default async function ParcelsPage({ searchParams }: PageProps<'/parcels'>) {
  const me = await requireMe();
  const { t, f, locale } = await getI18n();
  const params = await searchParams;
  const search = firstParam(params.search)?.trim().slice(0, 100) || undefined;
  const districtInput = firstParam(params.districtCode);
  const districtCode = districtInput && DISTRICT_CODES.includes(districtInput) ? districtInput : undefined;
  const surveyInput = firstParam(params.surveyType);
  const surveyType = isSurveyType(surveyInput) ? surveyInput : undefined;
  const page = pageParam(params.page);

  const result = await apiGet<Page<Parcel>>(
    withQuery('/parcels', { search, districtCode, surveyType, page, pageSize: PAGE_SIZE }),
  );
  const filtered = Boolean(search || districtCode || surveyType);

  return (
    <>
      <PageHeader
        title={t.parcels.title}
        description={t.parcels.description}
        actions={
          can(me.role, 'parcel.register') && (
            <ButtonLink href="/parcels/new">
              <Plus className="h-4 w-4" aria-hidden /> {t.overview.registerParcel}
            </ButtonLink>
          )
        }
      />

      <Card>
        <Form
          action="/parcels"
          className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-5 py-4"
        >
          <label htmlFor="search" className="sr-only">
            {t.parcels.searchLabel}
          </label>
          <Input
            id="search"
            name="search"
            type="search"
            defaultValue={search}
            maxLength={100}
            placeholder={t.parcels.searchLabel}
            className="sm:max-w-xs"
          />
          <label htmlFor="districtCode" className="sr-only">
            {t.plot.district}
          </label>
          <Select
            id="districtCode"
            name="districtCode"
            defaultValue={districtCode ?? ''}
            className="sm:max-w-52"
          >
            <option value="">{t.parcels.allDistricts}</option>
            {districtsByDivision(locale).map((group) => (
              <optgroup key={group.division.code} label={group.label}>
                {group.districts.map(({ district, label }) => (
                  <option key={district.code} value={district.code}>
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <label htmlFor="surveyType" className="sr-only">
            {t.plot.survey}
          </label>
          <Select id="surveyType" name="surveyType" defaultValue={surveyType ?? ''} className="sm:max-w-56">
            <option value="">{t.parcels.allSurveys}</option>
            {SURVEY_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.enums.survey[type]}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden /> {t.common.search}
          </Button>
          {filtered && (
            <ButtonLink href="/parcels" variant="ghost">
              {t.common.clear}
            </ButtonLink>
          )}
        </Form>

        {result.items.length === 0 ? (
          <EmptyState
            icon={LandPlot}
            title={filtered ? t.parcels.noMatch : t.parcels.empty}
            description={filtered ? t.parcels.noMatchText : undefined}
          />
        ) : (
          <Table caption={t.parcels.caption} minWidth="min-w-[820px]">
            <thead>
              <tr>
                <Th>{t.parcels.colPlot}</Th>
                <Th>{t.parcels.colLocation}</Th>
                <Th>{t.parcels.colKhatian}</Th>
                <Th className="text-right">{t.parcels.colArea}</Th>
                <Th>{t.parcels.colOwner}</Th>
                <Th>{t.parcels.colRegistered}</Th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((parcel) => (
                <tr key={parcel.id} className="hover:bg-stone-50/70">
                  <Td>
                    <Link
                      href={`/parcels/${parcel.id}`}
                      className="font-medium whitespace-nowrap text-stone-900 hover:text-brand-700 hover:underline"
                    >
                      {plotTitle(parcel, t, f)}
                    </Link>
                    <p className="text-xs text-stone-500">{t.enums.landUse[parcel.landUse]}</p>
                  </Td>
                  <Td className="max-w-xs text-stone-700">
                    {t.plot.mouza(parcel.mouza, f.digits(parcel.jlNumber))}
                    <p className="text-xs text-stone-500">
                      {parcel.upazila}, {districtName(parcel.districtCode, locale)}
                    </p>
                  </Td>
                  <Td className="whitespace-nowrap text-stone-700">{f.digits(parcel.khatianNumber)}</Td>
                  <Td className="text-right whitespace-nowrap text-stone-700 tabular-nums">
                    {f.area(parcel.areaDecimals)}
                  </Td>
                  <Td className="text-stone-700">{partyName(parcel.currentOwner, locale)}</Td>
                  <Td className="whitespace-nowrap text-stone-500">{f.date(parcel.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination
          page={result.page}
          pageSize={result.pageSize}
          total={result.total}
          href={(target) => withQuery('/parcels', { search, districtCode, surveyType, page: target })}
          t={t}
          f={f}
        />
      </Card>
    </>
  );
}

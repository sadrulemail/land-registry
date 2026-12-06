import { Search, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Hash } from '@/components/hash';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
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
import { apiGet, requireMe } from '@/lib/server-api';
import { PARTY_KINDS, type Page, type Party, type PartyKind } from '@/lib/types';
import { CreatePartyForm } from './create-party-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.parties.title };
}

const PAGE_SIZE = 25;
/** What the API accepts for an identity search once Bangla digits and spaces are normalised. */
const ID_SEARCH = /^[A-Za-z0-9০-৯/.\- ]{3,40}$/;

export default async function PartiesPage({ searchParams }: PageProps<'/parties'>) {
  const me = await requireMe();
  const { t, f } = await getI18n();
  const params = await searchParams;
  const search = firstParam(params.search)?.trim().slice(0, 100) || undefined;
  const kindInput = firstParam(params.kind)?.toUpperCase();
  const kind = PARTY_KINDS.find((value): value is PartyKind => value === kindInput);
  const canSearchById = can(me.role, 'party.searchById');
  const idInput = canSearchById ? firstParam(params.idNumber)?.trim() : undefined;
  const idNumber = idInput && ID_SEARCH.test(idInput) ? idInput : undefined;
  const page = pageParam(params.page);
  const result = await apiGet<Page<Party>>(
    withQuery('/parties', { search, kind, idNumber, page, pageSize: PAGE_SIZE }),
  );
  const showContact = can(me.role, 'party.seeContact');
  const canCreate = can(me.role, 'party.create');
  const filtered = Boolean(search || kind || idNumber);

  return (
    <>
      <PageHeader title={t.parties.title} description={t.parties.description} />
      <div className={canCreate ? 'grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : undefined}>
        <Card className="min-w-0">
          <Form
            action="/parties"
            className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-5 py-4"
          >
            <label htmlFor="search" className="sr-only">
              {t.parties.searchLabel}
            </label>
            <Input
              id="search"
              name="search"
              type="search"
              defaultValue={search}
              maxLength={100}
              placeholder={t.parties.searchPlaceholder}
              title={t.parties.searchLabel}
              className="sm:max-w-56"
            />
            {canSearchById && (
              <>
                <label htmlFor="idNumber" className="sr-only">
                  {t.parties.idSearchLabel}
                </label>
                <Input
                  id="idNumber"
                  name="idNumber"
                  type="search"
                  defaultValue={idNumber}
                  maxLength={40}
                  placeholder={t.parties.idSearchPlaceholder}
                  title={t.parties.idSearchLabel}
                  autoComplete="off"
                  className="sm:max-w-48"
                />
              </>
            )}
            <label htmlFor="kind" className="sr-only">
              {t.parties.kind}
            </label>
            <Select id="kind" name="kind" defaultValue={kind ?? ''} className="sm:max-w-40">
              <option value="">{t.parties.allKinds}</option>
              {PARTY_KINDS.map((value) => (
                <option key={value} value={value}>
                  {t.enums.partyKind[value]}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="secondary">
              <Search className="h-4 w-4" aria-hidden /> {t.common.search}
            </Button>
            {filtered && (
              <ButtonLink href="/parties" variant="ghost">
                {t.common.clear}
              </ButtonLink>
            )}
          </Form>

          {result.items.length === 0 ? (
            <EmptyState icon={Users} title={filtered ? t.parties.noMatch : t.parties.empty} />
          ) : (
            <Table caption={t.parties.caption} minWidth="min-w-[720px]">
              <thead>
                <tr>
                  <Th>{t.parties.colName}</Th>
                  <Th>{t.parties.colKind}</Th>
                  <Th>{t.parties.colIdentity}</Th>
                  <Th>{t.parties.colRef}</Th>
                  {showContact && <Th>{t.parties.colContact}</Th>}
                  <Th>{t.parties.colRecorded}</Th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((party) => (
                  <tr key={party.id} className="hover:bg-stone-50/70">
                    <Td>
                      <Link
                        href={`/parties/${party.id}`}
                        className="font-medium text-stone-900 hover:text-brand-700 hover:underline"
                      >
                        {party.displayName}
                      </Link>
                      {party.nameBn && (
                        <span lang="bn" className="block text-xs text-stone-500">
                          {party.nameBn}
                        </span>
                      )}
                      {party.erased && (
                        <Badge className="mt-1" tone="neutral">
                          {t.common.erased}
                        </Badge>
                      )}
                    </Td>
                    <Td className="text-stone-700">{t.enums.partyKind[party.kind]}</Td>
                    <Td className="whitespace-nowrap text-stone-700">
                      {party.idType && party.idNumber ? (
                        <>
                          <span className="block text-xs text-stone-500">{t.enums.idType[party.idType]}</span>
                          <span className="font-mono text-[12.5px]">{f.digits(party.idNumber)}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td>
                      <Hash value={party.ref} keep={4} />
                    </Td>
                    {showContact && (
                      <Td className="text-stone-700">
                        {party.phone && <span className="block whitespace-nowrap">{party.phone}</span>}
                        {party.contactEmail && <span className="block">{party.contactEmail}</span>}
                        {!party.phone && !party.contactEmail && '—'}
                      </Td>
                    )}
                    <Td className="whitespace-nowrap text-stone-500">{f.date(party.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            href={(target) => withQuery('/parties', { search, kind, idNumber, page: target })}
            t={t}
            f={f}
          />
        </Card>

        {canCreate && (
          <Card className="self-start">
            <CardHeader title={t.parties.recordTitle} description={t.parties.recordDescription} />
            <CardBody>
              <CreatePartyForm />
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}

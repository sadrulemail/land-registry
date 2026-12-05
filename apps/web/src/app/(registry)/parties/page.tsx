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
import { formatDate, humanize } from '@/lib/format';
import { firstParam, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import { PARTY_KINDS, type Page, type Party, type PartyKind } from '@/lib/types';
import { CreatePartyForm } from './create-party-form';

export const metadata: Metadata = { title: 'Parties' };

const PAGE_SIZE = 25;

export default async function PartiesPage({ searchParams }: PageProps<'/parties'>) {
  const me = await requireMe();
  const params = await searchParams;
  const search = firstParam(params.search)?.slice(0, 100);
  const kindInput = firstParam(params.kind)?.toUpperCase();
  const kind = PARTY_KINDS.find((value): value is PartyKind => value === kindInput);
  const page = pageParam(params.page);
  const result = await apiGet<Page<Party>>(
    withQuery('/parties', { search, kind, page, pageSize: PAGE_SIZE }),
  );
  const showContact = can(me.role, 'party.seeContact');
  const canCreate = can(me.role, 'party.create');

  return (
    <>
      <PageHeader
        title="Parties"
        description="People and organisations property can be recorded against. Their names and contact details stay in the registry; the ledger only sees a pseudonymous reference."
      />
      <div className={canCreate ? 'grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : undefined}>
        <Card className="min-w-0">
          <Form
            action="/parties"
            className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-5 py-4"
          >
            <label htmlFor="search" className="sr-only">
              Name
            </label>
            <Input
              id="search"
              name="search"
              type="search"
              defaultValue={search}
              maxLength={100}
              placeholder="Search by name"
              className="sm:max-w-xs"
            />
            <label htmlFor="kind" className="sr-only">
              Kind
            </label>
            <Select id="kind" name="kind" defaultValue={kind ?? ''} className="sm:max-w-40">
              <option value="">All kinds</option>
              {PARTY_KINDS.map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="secondary">
              <Search className="h-4 w-4" aria-hidden /> Search
            </Button>
            {(search || kind) && (
              <ButtonLink href="/parties" variant="ghost">
                Clear
              </ButtonLink>
            )}
          </Form>

          {result.items.length === 0 ? (
            <EmptyState
              icon={Users}
              title={search || kind ? 'No parties match' : 'No parties recorded yet'}
            />
          ) : (
            <Table caption="Parties">
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Kind</Th>
                  <Th>Ledger reference</Th>
                  {showContact && <Th>Contact</Th>}
                  <Th>Recorded</Th>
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
                      {party.erased && (
                        <Badge className="ml-2" tone="neutral">
                          Erased
                        </Badge>
                      )}
                    </Td>
                    <Td className="text-stone-700">{humanize(party.kind)}</Td>
                    <Td>
                      <Hash value={party.ref} keep={4} />
                    </Td>
                    {showContact && <Td className="text-stone-700">{party.contactEmail ?? '—'}</Td>}
                    <Td className="whitespace-nowrap text-stone-500">{formatDate(party.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            href={(target) => withQuery('/parties', { search, kind, page: target })}
          />
        </Card>

        {canCreate && (
          <Card className="self-start">
            <CardHeader
              title="Record a party"
              description="Before registering a parcel to them or transferring one."
            />
            <CardBody>
              <CreatePartyForm />
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}

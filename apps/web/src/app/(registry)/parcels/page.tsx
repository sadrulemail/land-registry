import { LandPlot, Plus, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { formatArea, formatDate, humanize } from '@/lib/format';
import { firstParam, pageParam, withQuery } from '@/lib/navigation';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Page, Parcel } from '@/lib/types';

export const metadata: Metadata = { title: 'Parcels' };

const PAGE_SIZE = 20;
const JURISDICTION = /^[A-Z]{2}-[A-Z0-9]{1,13}$/;

export default async function ParcelsPage({ searchParams }: PageProps<'/parcels'>) {
  const me = await requireMe();
  const params = await searchParams;
  const search = firstParam(params.search)?.slice(0, 100);
  const jurisdictionInput = firstParam(params.jurisdiction)?.toUpperCase();
  const jurisdiction =
    jurisdictionInput && JURISDICTION.test(jurisdictionInput) ? jurisdictionInput : undefined;
  const page = pageParam(params.page);

  const result = await apiGet<Page<Parcel>>(
    withQuery('/parcels', { search, jurisdiction, page, pageSize: PAGE_SIZE }),
  );
  const filtered = Boolean(search || jurisdiction);

  return (
    <>
      <PageHeader
        title="Parcels"
        description="Every parcel on the register, with its recorded owner. Open a parcel for its ownership history, documents and ledger record."
        actions={
          can(me.role, 'parcel.register') && (
            <ButtonLink href="/parcels/new">
              <Plus className="h-4 w-4" aria-hidden /> Register parcel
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
            Title number or address
          </label>
          <Input
            id="search"
            name="search"
            type="search"
            defaultValue={search}
            maxLength={100}
            placeholder="Title number or address"
            className="sm:max-w-xs"
          />
          <label htmlFor="jurisdiction" className="sr-only">
            Jurisdiction
          </label>
          <Input
            id="jurisdiction"
            name="jurisdiction"
            defaultValue={jurisdictionInput}
            placeholder="Jurisdiction, e.g. DM-NORTH"
            className="uppercase placeholder:normal-case sm:max-w-60"
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden /> Search
          </Button>
          {filtered && (
            <ButtonLink href="/parcels" variant="ghost">
              Clear
            </ButtonLink>
          )}
        </Form>
        {jurisdictionInput && !jurisdiction && (
          <Alert tone="warning" className="mx-5 mt-4">
            A jurisdiction looks like a country code, a hyphen and a district, for example DM-NORTH. It was
            left out of the search.
          </Alert>
        )}

        {result.items.length === 0 ? (
          <EmptyState
            icon={LandPlot}
            title={filtered ? 'No parcels match' : 'No parcels registered yet'}
            description={filtered ? 'Try a shorter search, or clear the filters.' : undefined}
          />
        ) : (
          <Table caption="Parcels on the register">
            <thead>
              <tr>
                <Th>Title</Th>
                <Th>Address</Th>
                <Th>Land use</Th>
                <Th className="text-right">Area</Th>
                <Th>Registered owner</Th>
                <Th>Registered</Th>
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
                      {parcel.titleNumber}
                    </Link>
                    <p className="text-xs text-stone-500">{parcel.jurisdiction}</p>
                  </Td>
                  <Td className="max-w-xs text-stone-700">{parcel.address}</Td>
                  <Td className="text-stone-700">{humanize(parcel.landUse)}</Td>
                  <Td className="text-right whitespace-nowrap text-stone-700 tabular-nums">
                    {formatArea(parcel.areaSqM)}
                  </Td>
                  <Td className="text-stone-700">{parcel.currentOwner.displayName}</Td>
                  <Td className="whitespace-nowrap text-stone-500">{formatDate(parcel.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination
          page={result.page}
          pageSize={result.pageSize}
          total={result.total}
          href={(target) => withQuery('/parcels', { search, jurisdiction, page: target })}
        />
      </Card>
    </>
  );
}

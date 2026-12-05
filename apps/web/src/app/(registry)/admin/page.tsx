import { Building, UserPlus, Users } from 'lucide-react';
import type { Metadata } from 'next';
import { Forbidden } from '@/components/forbidden';
import { Hash } from '@/components/hash';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  PageHeader,
  RoleBadge,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Organization, Page, User } from '@/lib/types';
import { CreateOrganizationForm, CreateUserForm, UserStatusToggle } from './admin-forms';

export const metadata: Metadata = { title: 'Administration' };

export default async function AdminPage() {
  const me = await requireMe();
  if (!can(me.role, 'users.read')) return <Forbidden what="administration" />;

  const [users, organizations] = await Promise.all([
    apiGet<Page<User>>('/users?pageSize=100'),
    apiGet<Organization[]>('/organizations'),
  ]);
  const manage = can(me.role, 'users.manage');

  return (
    <>
      <PageHeader
        title="Administration"
        description="Organisations and the people who work in the registry. Registrars and conveyancers sign ledger transactions with a custodial key held by the registry's signing service."
      />

      <Card>
        <CardHeader icon={Users} title="Users" description={`${users.total} accounts`} />
        {users.items.length === 0 ? (
          <EmptyState icon={Users} title="No users" />
        ) : (
          <Table caption="User accounts">
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Organisation</Th>
                <Th>Signing account</Th>
                <Th>Last sign-in</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {users.items.map((user) => (
                <tr key={user.id}>
                  <Td>
                    <p className="font-medium text-stone-900">{user.name}</p>
                    <p className="text-xs text-stone-500">{user.email}</p>
                  </Td>
                  <Td>
                    <RoleBadge role={user.role} />
                  </Td>
                  <Td className="text-stone-700">{user.organization.name}</Td>
                  <Td>
                    {user.signerAddress ? (
                      <Hash value={user.signerAddress} keep={4} />
                    ) : (
                      <span className="text-stone-400">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-stone-500">{formatDateTime(user.lastLoginAt)}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={user.isActive ? 'green' : 'neutral'}>
                        {user.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                      {manage && user.id !== me.id && (
                        <UserStatusToggle userId={user.id} isActive={user.isActive} />
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {manage && (
          <Card>
            <CardHeader
              icon={UserPlus}
              title="Add a user"
              description="The role must suit the organisation's kind."
            />
            <CardBody>
              <CreateUserForm organizations={organizations} />
            </CardBody>
          </Card>
        )}
        <Card className="self-start">
          <CardHeader icon={Building} title="Organisations" />
          <ul className="divide-y divide-stone-100">
            {organizations.map((organization) => (
              <li
                key={organization.id}
                className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm"
              >
                <span className="font-medium text-stone-900">{organization.name}</span>
                <span className="text-xs text-stone-500">{humanize(organization.kind)}</span>
              </li>
            ))}
          </ul>
          {manage && (
            <div className="border-t border-stone-100 px-5 py-4">
              <CreateOrganizationForm />
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

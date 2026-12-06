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
import { getI18n } from '@/lib/i18n/server';
import { can } from '@/lib/permissions';
import { apiGet, requireMe } from '@/lib/server-api';
import type { Organization, Page, User } from '@/lib/types';
import { CreateOrganizationForm, CreateUserForm, UserStatusToggle } from './admin-forms';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.title };
}

export default async function AdminPage() {
  const me = await requireMe();
  if (!can(me.role, 'users.read')) return <Forbidden />;
  const { t, f } = await getI18n();

  const [users, organizations] = await Promise.all([
    apiGet<Page<User>>('/users?pageSize=100'),
    apiGet<Organization[]>('/organizations'),
  ]);
  const manage = can(me.role, 'users.manage');

  return (
    <>
      <PageHeader title={t.admin.title} description={t.admin.description} />

      <Card>
        <CardHeader
          icon={Users}
          title={t.admin.usersTitle}
          description={t.admin.accounts(users.total, f.count(users.total))}
        />
        {users.items.length === 0 ? (
          <EmptyState icon={Users} title={t.admin.noUsers} />
        ) : (
          <Table caption={t.admin.usersCaption} minWidth="min-w-[820px]">
            <thead>
              <tr>
                <Th>{t.admin.colUser}</Th>
                <Th>{t.admin.colRole}</Th>
                <Th>{t.admin.colOrganisation}</Th>
                <Th>{t.admin.colSigning}</Th>
                <Th>{t.admin.colLastSignIn}</Th>
                <Th>{t.admin.colStatus}</Th>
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
                    <RoleBadge role={user.role} label={t.enums.role[user.role]} />
                  </Td>
                  <Td className="text-stone-700">{user.organization.name}</Td>
                  <Td>
                    {user.signerAddress ? (
                      <Hash value={user.signerAddress} keep={4} />
                    ) : (
                      <span className="text-stone-400">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-stone-500">{f.dateTime(user.lastLoginAt)}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={user.isActive ? 'green' : 'neutral'}>
                        {user.isActive ? t.admin.active : t.admin.deactivated}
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
            <CardHeader icon={UserPlus} title={t.admin.addUser} description={t.admin.addUserDescription} />
            <CardBody>
              <CreateUserForm organizations={organizations} />
            </CardBody>
          </Card>
        )}
        <Card className="self-start">
          <CardHeader icon={Building} title={t.admin.organisationsTitle} />
          <ul className="divide-y divide-stone-100">
            {organizations.map((organization) => (
              <li
                key={organization.id}
                className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm"
              >
                <span className="font-medium text-stone-900">{organization.name}</span>
                <span className="text-xs text-stone-500">{t.enums.organizationKind[organization.kind]}</span>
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

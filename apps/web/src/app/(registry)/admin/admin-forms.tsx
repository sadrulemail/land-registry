'use client';

import { type FormEvent, useRef, useState } from 'react';
import { Button, Field, FormError, Input, Select } from '@/components/ui';
import { api } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n/client';
import { ROLE_ORGANIZATION_KINDS, signsOnLedger } from '@/lib/permissions';
import { ORGANIZATION_KINDS, type Organization, ROLES, type Role } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

export function CreateUserForm({ organizations }: { organizations: Organization[] }) {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const [role, setRole] = useState<Role | ''>('');
  const { pending, error, submit } = useSubmit();
  const eligible = role
    ? organizations.filter((org) => ROLE_ORGANIZATION_KINDS[role].includes(org.kind))
    : [];
  const needsKey = role !== '' && signsOnLedger(role);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const signerKeyRef = String(form.get('signerKeyRef') ?? '')
      .trim()
      .toUpperCase();
    submit(async () => {
      await api('/users', {
        json: {
          email: String(form.get('email')).trim(),
          name: String(form.get('name')).trim(),
          password: form.get('password'),
          role,
          organizationId: form.get('organizationId'),
          ...(needsKey ? { signerKeyRef } : {}),
        },
      });
      formRef.current?.reset();
      setRole('');
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.admin.fullName} htmlFor="user-name">
          <Input id="user-name" name="name" required minLength={2} maxLength={120} autoComplete="off" />
        </Field>
        <Field label={t.admin.email} htmlFor="user-email">
          <Input id="user-email" name="email" type="email" required maxLength={254} autoComplete="off" />
        </Field>
      </div>
      <Field label={t.admin.initialPassword} htmlFor="user-password" hint={t.admin.passwordHint}>
        <Input
          id="user-password"
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          aria-describedby="user-password-hint"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.admin.role} htmlFor="user-role">
          <Select
            id="user-role"
            required
            value={role}
            onChange={(event) => setRole(event.target.value as Role | '')}
          >
            <option value="" disabled>
              {t.common.choose}
            </option>
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {t.enums.role[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.admin.organisation} htmlFor="user-organization">
          <Select
            id="user-organization"
            name="organizationId"
            required
            defaultValue=""
            key={role}
            disabled={!role}
          >
            <option value="" disabled>
              {role ? t.common.choose : t.admin.chooseRoleFirst}
            </option>
            {eligible.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {needsKey && (
        <Field label={t.admin.signingKeyRef} htmlFor="user-signer" hint={t.admin.signingKeyHint}>
          <Input
            id="user-signer"
            name="signerKeyRef"
            required
            pattern="[Ss][Ii][Gg][Nn][Ee][Rr]_[Kk][Ee][Yy]_[A-Za-z0-9_]{1,48}"
            className="font-mono text-[13px] uppercase"
            autoComplete="off"
            aria-describedby="user-signer-hint"
          />
        </Field>
      )}
      <Button type="submit" loading={pending}>
        {t.admin.createAccount}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function UserStatusToggle({ userId, isActive }: { userId: string; isActive: boolean }) {
  const { t } = useI18n();
  const { pending, error, submit } = useSubmit();
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        loading={pending}
        onClick={() =>
          submit(async () => {
            await api(`/users/${userId}/status`, { method: 'PATCH', json: { isActive: !isActive } });
          })
        }
      >
        {isActive ? t.admin.deactivate : t.admin.reactivate}
      </Button>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </>
  );
}

export function CreateOrganizationForm() {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit(async () => {
      await api('/organizations', {
        json: { name: String(form.get('name')).trim(), kind: form.get('kind') },
      });
      formRef.current?.reset();
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <p className="text-sm font-medium text-stone-800">{t.admin.addOrganisation}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="org-name" className="sr-only">
          {t.admin.name}
        </label>
        <Input
          id="org-name"
          name="name"
          required
          minLength={2}
          maxLength={120}
          placeholder={t.admin.name}
          autoComplete="off"
        />
        <label htmlFor="org-kind" className="sr-only">
          {t.admin.kind}
        </label>
        <Select id="org-kind" name="kind" required defaultValue="" className="sm:max-w-44">
          <option value="" disabled>
            {t.admin.kindPlaceholder}
          </option>
          {ORGANIZATION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t.enums.organizationKind[kind]}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary" loading={pending}>
          {t.admin.add}
        </Button>
      </div>
      <FormError message={error} />
    </form>
  );
}

import { Role } from '../../common/auth/role';
import { OrganizationKind } from './organization.entity';
import { ledgerRoleOf, roleAssignmentProblem, signsOnLedger } from './role-policy';

describe('role policy', () => {
  it('lets each role join the organisations it belongs to', () => {
    expect(roleAssignmentProblem(Role.Admin, OrganizationKind.RegistryOffice, false)).toBeNull();
    expect(roleAssignmentProblem(Role.Registrar, OrganizationKind.RegistryOffice, true)).toBeNull();
    expect(roleAssignmentProblem(Role.Conveyancer, OrganizationKind.LawFirm, true)).toBeNull();
    expect(roleAssignmentProblem(Role.Conveyancer, OrganizationKind.RealEstate, true)).toBeNull();
    expect(roleAssignmentProblem(Role.Agent, OrganizationKind.RealEstate, false)).toBeNull();
    expect(roleAssignmentProblem(Role.Auditor, OrganizationKind.AuditFirm, false)).toBeNull();
  });

  it('keeps registry powers inside the registry office', () => {
    expect(roleAssignmentProblem(Role.Registrar, OrganizationKind.LawFirm, true)).toMatchObject({
      code: 'ROLE_NOT_ALLOWED_FOR_ORGANIZATION',
      message: 'The REGISTRAR role is for staff of a registry office.',
    });
    expect(roleAssignmentProblem(Role.Admin, OrganizationKind.RealEstate, false)?.code).toBe(
      'ROLE_NOT_ALLOWED_FOR_ORGANIZATION',
    );
  });

  it('requires a signing key exactly for the roles that sign on the ledger', () => {
    expect(roleAssignmentProblem(Role.Conveyancer, OrganizationKind.LawFirm, false)?.code).toBe(
      'SIGNING_KEY_REQUIRED',
    );
    expect(roleAssignmentProblem(Role.Agent, OrganizationKind.RealEstate, true)?.code).toBe(
      'SIGNING_KEY_NOT_ALLOWED',
    );
    expect(signsOnLedger(Role.Registrar)).toBe(true);
    expect(signsOnLedger(Role.Auditor)).toBe(false);
  });

  it('maps signing roles to ledger roles', () => {
    expect(ledgerRoleOf(Role.Registrar)).toBe('REGISTRAR');
    expect(ledgerRoleOf(Role.Conveyancer)).toBe('CONVEYANCER');
    expect(() => ledgerRoleOf(Role.Agent)).toThrow('does not sign');
  });
});

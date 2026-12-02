import { useQuery } from '@tanstack/react-query';
import { useAuth } from './hooks/useAuth';
import { apiClient } from '../../lib/api-client';

type EspoRole = { id: string; exportPermission?: string; massUpdatePermission?: string; data?: Record<string, unknown>; fieldData?: Record<string, Record<string, string>> };
type UserRoles = { rolesIds?: string[] };
type RoleList = { list?: EspoRole[] };

export type BidarPermission = 'export' | 'import' | 'massUpdate' | 'editOpportunity' | 'editActivity' | 'editCareCard' | 'readCareCards' | 'reassignOpportunity' | 'readDealAmount';

const scopeValue = (role: EspoRole, scope: string, permission: string): string | undefined => {
  const value = role.data?.[scope];
  return value && typeof value === 'object' ? (value as Record<string, string>)[permission] : undefined;
};

const fieldPermission = (role: EspoRole, scope: string, field: string): string | undefined => {
  const value = role.fieldData?.[scope]?.[field];
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, string>;
    return record.edit ?? record.read;
  }
  return undefined;
};

export function roleGrantsPermission(roles: EspoRole[], permission: BidarPermission): boolean {
  if (!roles.length) return false;
  const values = roles.map((role) => {
    if (permission === 'export') return role.exportPermission;
    if (permission === 'import') return role.data?.Import === true ? 'yes' : 'no';
    if (permission === 'massUpdate') return role.massUpdatePermission;
    if (permission === 'editOpportunity') return scopeValue(role, 'Opportunity', 'edit');
    if (permission === 'editActivity') return scopeValue(role, 'Task', 'edit');
    if (permission === 'editCareCard') return scopeValue(role, 'BidarCareCard', 'edit');
    if (permission === 'readCareCards') return scopeValue(role, 'BidarCareCard', 'read');
    if (permission === 'reassignOpportunity') return fieldPermission(role, 'Opportunity', 'assignedUserId');
    return fieldPermission(role, 'Opportunity', 'amount');
  });
  const denied = values.some((value) => value === 'no' || value === 'none');
  if (denied) return false;
  return values.some((value) => permission === 'editOpportunity'
    || permission === 'editActivity' || permission === 'editCareCard' || permission === 'readCareCards'
    ? ['all', 'own', 'team'].includes(value || '')
    : permission === 'readDealAmount' || permission === 'reassignOpportunity' ? value !== 'no' : value === 'yes');
}

export function isAdminUser(user: { isAdmin?: boolean; type?: string; roles?: string[] } | null): boolean {
  return Boolean(user?.isAdmin || user?.type === 'admin' || user?.roles?.includes('admin'));
}

export async function fetchUserRoles(userId: string): Promise<EspoRole[]> {
  // EspoCRM core disables ACL for Role, so regular users cannot read their role
  // links directly. This endpoint exposes only the authenticated user's own roles.
  try {
    const own = await apiClient.get<RoleList>('/BidarCurrentUserRoles');
    if (own.list?.length) return own.list;
  } catch {
    // Fall through to the legacy link-list path for older installations.
  }
  try {
    const linked = await apiClient.get<RoleList>(`/User/${encodeURIComponent(userId)}/roles?maxSize=200`);
    if (linked.list?.length) return linked.list;
  } catch {
    // Fall back to the role ID list on the user record for installations without link-list access.
  }
  const current = await apiClient.get<UserRoles>(`/User/${encodeURIComponent(userId)}?select=rolesIds`);
  return Promise.all((current.rolesIds || []).map((id) => apiClient.get<EspoRole>(`/Role/${encodeURIComponent(id)}`)));
}

export function usePermissions() {
  const { user } = useAuth();
  const admin = isAdminUser(user);
  const rolesQuery = useQuery<EspoRole[]>({
    queryKey: ['user-permissions', user?.id],
    enabled: Boolean(user?.id && !admin),
    staleTime: 60_000,
    queryFn: () => fetchUserRoles(user!.id),
  });
  const allowed = (permission: BidarPermission) => {
    if (admin) return true;
    if (!user || rolesQuery.isLoading || rolesQuery.isError) return false;
    return roleGrantsPermission(rolesQuery.data || [], permission);
  };
  return { canExport: allowed('export'), canImport: allowed('import'), canMassUpdate: allowed('massUpdate'), canEditOpportunity: allowed('editOpportunity'), canEditActivities: allowed('editActivity'), canEditCareCards: allowed('editCareCard'), canReadCareCards: allowed('readCareCards'), canReassignOpportunity: allowed('reassignOpportunity'), canReadDealAmount: allowed('readDealAmount'), isLoading: rolesQuery.isLoading };
}

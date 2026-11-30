import { describe, expect, it, vi } from 'vitest';
import { fetchUserRoles, isAdminUser, roleGrantsPermission } from '../features/auth/usePermissions';
import { apiClient } from '../lib/api-client';

describe('roleGrantsPermission', () => {
  it('recognizes the built-in administrator role', () => {
    expect(isAdminUser({ isAdmin: true })).toBe(true);
    expect(isAdminUser({ type: 'admin' })).toBe(true);
    expect(isAdminUser({ roles: ['admin'] })).toBe(true);
    expect(isAdminUser({ roles: ['sales-rep'] })).toBe(false);
  });
  it('grants exports and opportunity edits only when an assigned role allows them', () => {
    expect(roleGrantsPermission([{ id: 'sales', exportPermission: 'yes', data: { Opportunity: { edit: 'team' } } }], 'export')).toBe(true);
    expect(roleGrantsPermission([{ id: 'sales', exportPermission: 'no', data: { Opportunity: { edit: 'no' } } }], 'export')).toBe(false);
    expect(roleGrantsPermission([{ id: 'sales', data: { Opportunity: { edit: 'team' } } }], 'editOpportunity')).toBe(true);
  });

  it('resolves import, activity, card, reassignment, and amount field permissions', () => {
    const role = { id: 'sales', data: { Import: true, Task: { edit: 'all' }, BidarCareCard: { edit: 'no' } }, fieldData: { Opportunity: { assignedUserId: 'no', amount: 'no' } } };
    expect(roleGrantsPermission([role], 'import')).toBe(true);
    expect(roleGrantsPermission([role], 'editActivity')).toBe(true);
    expect(roleGrantsPermission([role], 'editCareCard')).toBe(false);
    expect(roleGrantsPermission([role], 'readCareCards')).toBe(false);
    expect(roleGrantsPermission([role], 'reassignOpportunity')).toBe(false);
    expect(roleGrantsPermission([role], 'readDealAmount')).toBe(false);
  });
  it('allows care-card report loading only for roles with a readable scope', () => {
    expect(roleGrantsPermission([{ id: 'manager', data: { BidarCareCard: { read: 'team' } } }], 'readCareCards')).toBe(true);
    expect(roleGrantsPermission([{ id: 'restricted', data: { BidarCareCard: { read: 'no' } } }], 'readCareCards')).toBe(false);
  });

  it('loads the assigned role records through Espo user-role links', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/BidarCurrentUserRoles')) return { list: [] };
      return { list: [{ id: 'role-1', name: 'Sales', exportPermission: 'yes' }] };
    });
    const roles = await fetchUserRoles('user-1');
    expect(apiClient.get).toHaveBeenCalledWith('/User/user-1/roles?maxSize=200');
    expect(roles).toEqual([{ id: 'role-1', name: 'Sales', exportPermission: 'yes' }]);
  });
});

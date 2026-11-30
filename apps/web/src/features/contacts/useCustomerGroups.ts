import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { EspoListResponse } from '../../types/espocrm';

export interface CustomerGroupOption {
  id: string;
  name: string;
  color?: string;
  parentId?: string;
  isActive?: boolean;
}

/** Server-defined customer groups (§21): dynamic names + colors for filters and cards. */
export function useCustomerGroups() {
  const query = useQuery<EspoListResponse<CustomerGroupOption>>({
    queryKey: ['bidarCustomerGroups'],
    queryFn: () => apiClient.get('/BidarCustomerGroup?maxSize=200'),
    staleTime: 1000 * 60 * 5,
  });

  const groups = useMemo(
    () => (query.data?.list || []).filter((group) => group.isActive !== false && Boolean(group.name)),
    [query.data],
  );

  const colorByName = useMemo(() => {
    const map: Record<string, string> = {};
    groups.forEach((group) => {
      if (group.color) map[group.name] = group.color;
    });
    return map;
  }, [groups]);

  return { groups, colorByName, isLoading: query.isLoading };
}

export default useCustomerGroups;

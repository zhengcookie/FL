import { useQuery } from '@tanstack/react-query'
import { credentialApi } from '@/api/credential'
import { positionApi } from '@/api/position'

export const recruitMetaKeys = {
  positions: ['positions', 'public'] as const,
  credentials: ['credentials', 'list'] as const,
}

export function useRecruitPositionOptions() {
  return useQuery({
    queryKey: recruitMetaKeys.positions,
    queryFn: () => positionApi.listPublic({ silent: true }),
    staleTime: 5 * 60 * 1000,
  })
}

export function useRecruitCredentialOptions() {
  return useQuery({
    queryKey: recruitMetaKeys.credentials,
    queryFn: () => credentialApi.listCredentials(),
    staleTime: 5 * 60 * 1000,
  })
}

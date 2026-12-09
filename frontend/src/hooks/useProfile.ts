import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchProfile, updateProfile } from '../services/profile'
import type { SettingsForm } from '../types/forms'
import { queryKeys } from './queryKeys'

export function useProfile() {
  return useQuery({ queryKey: queryKeys.profile, queryFn: fetchProfile })
}

export function useUpdateProfile() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (form: SettingsForm) => updateProfile(form),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.profile }),
  })
}

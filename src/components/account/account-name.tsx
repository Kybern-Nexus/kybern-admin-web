"use client";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { getAccountProfile, profileQueryKey } from "@/lib/api/profile";
export function AccountName({ fallback }: { fallback: string }) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: [...profileQueryKey, user?.id],
    queryFn: ({ signal }) => getAccountProfile(signal),
    enabled: Boolean(user),
    retry: false,
    staleTime: 60_000,
  });
  return <>{query.data?.data.displayName || fallback}</>;
}

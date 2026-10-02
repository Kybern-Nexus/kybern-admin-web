"use client";

import React, { createContext, useContext, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getCurrentUser,
  login as apiLogin,
  logout as apiLogout,
  type User,
  type CurrentUserData,
  type LoginRequest,
  type LoginData,
} from "@/lib/api/auth";

export interface AuthContextValue {
  user: User | null;
  sessionId: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<LoginData>;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    refetch,
  } = useQuery<CurrentUserData | null, Error>({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        return await getCurrentUser();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      const loginData = await apiLogin(credentials);
      queryClient.setQueryData(["auth", "me"], {
        user: loginData.user,
        sessionId: "active",
      });
      queryClient.invalidateQueries();
      return loginData;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiLogout();
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.invalidateQueries();
    },
  });

  const handleLogin = useCallback(
    async (credentials: LoginRequest) => {
      return await loginMutation.mutateAsync(credentials);
    },
    [loginMutation]
  );

  const handleLogout = useCallback(async () => {
    await logoutMutation.mutateAsync();
  }, [logoutMutation]);

  const handleRefetch = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: data?.user || null,
      sessionId: data?.sessionId || null,
      isLoading,
      isAuthenticated: Boolean(data?.user),
      login: handleLogin,
      logout: handleLogout,
      refetchUser: handleRefetch,
    }),
    [data, isLoading, handleLogin, handleLogout, handleRefetch]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

"use client";

import { isAuthError } from "@/lib/errors";
import React, {
  createContext,
  useContext,
  useCallback,
  useMemo,
  useEffect,
} from "react";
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
  sessionError: Error | null;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  login: (credentials: LoginRequest) => Promise<LoginData>;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const invalidateSession = () => {
      void queryClient.cancelQueries();
      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] !== "auth" || query.queryKey[1] !== "me",
      });
      queryClient.setQueryData(["auth", "me"], null);
    };
    window.addEventListener("kybern:session-invalid", invalidateSession);
    return () =>
      window.removeEventListener("kybern:session-invalid", invalidateSession);
  }, [queryClient]);

  const { data, isLoading, error, refetch } = useQuery<
    CurrentUserData | null,
    Error
  >({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        return await getCurrentUser();
      } catch (error) {
        if (isAuthError(error)) return null;
        throw error;
      }
    },
    retry: false,
    refetchOnWindowFocus: "always",
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      await queryClient.cancelQueries();
      const loginData = await apiLogin(credentials);
      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] !== "auth" || query.queryKey[1] !== "me",
      });
      queryClient.setQueryData(["auth", "me"], {
        user: loginData.user,
        sessionId: "active",
        mustChangePassword: loginData.mustChangePassword,
      });
      queryClient.invalidateQueries();
      return loginData;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await apiLogout();
      } catch (error) {
        if (!isAuthError(error)) throw error;
      }
      await queryClient.cancelQueries();
      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] !== "auth" || query.queryKey[1] !== "me",
      });
      queryClient.setQueryData(["auth", "me"], null);
    },
  });

  const handleLogin = useCallback(
    async (credentials: LoginRequest) => {
      return await loginMutation.mutateAsync(credentials);
    },
    [loginMutation],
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
      sessionError: error,
      isAuthenticated: Boolean(data?.user),
      mustChangePassword: data?.mustChangePassword ?? false,
      login: handleLogin,
      logout: handleLogout,
      refetchUser: handleRefetch,
    }),
    [data, isLoading, error, handleLogin, handleLogout, handleRefetch],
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

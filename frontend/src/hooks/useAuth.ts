import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authMe, authLogout, type AuthUser } from "../services/api";

export function useAuth() {
  const queryClient = useQueryClient();

  const { data: user, isLoading, error } = useQuery<AuthUser>({
    queryKey: ["auth", "me"],
    queryFn: authMe,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const isAuthenticated = !!user && !error;

  async function logout() {
    await authLogout();
    queryClient.setQueryData(["auth", "me"], null);
    queryClient.clear();
  }

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  }

  return { user, isLoading, isAuthenticated, logout, invalidate };
}

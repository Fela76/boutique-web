"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api, type Page } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { userSchema, type User } from "./schemas";

/** `GET /users` — liste paginée, en ligne seulement (PRD section 8). */
export function useUsers(page: number): UseQueryResult<Page<User>> {
  return useQuery({
    queryKey: keys.users.list({ page }),
    queryFn: () => api.getPage("/users", userSchema, { page, limit: 20 }),
  });
}

"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { userSchema, type CreateUserForm, type User } from "./schemas";

export function useCreateUser(): UseMutationResult<User, Error, CreateUserForm> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: CreateUserForm) => api.post("/users", form, userSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.users.all }),
  });
}

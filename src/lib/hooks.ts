import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchCases, fetchTrash } from "./cases";
import { toast } from "sonner";

export function useCases() {
  return useQuery({ queryKey: ["cases"], queryFn: fetchCases, staleTime: 30_000 });
}

export function useTrash() {
  return useQuery({ queryKey: ["trash"], queryFn: fetchTrash });
}

/** Wrap any change so the lists refresh and errors are shown. */
export function useAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cases"] });
      qc.invalidateQueries({ queryKey: ["trash"] });
      qc.invalidateQueries({ queryKey: ["history"] });
    },
    onError: (e: Error) => toast.error(e.message || "Something went wrong"),
  });
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "../account";
import { ApiError, request, message } from "../api/client";
export type Summary = {
  id: string;
  format: string;
  created: string;
  status: "complete";
  confirmed: number;
  extracted: number;
};
export type Finding = {
  kind: string;
  line: number;
  value: string;
  correction: string | null;
  method: string;
  category: string;
  decision: "pending" | "confirmed" | "rejected";
  key: string;
};
export type Analysis = Omit<Summary, "confirmed" | "extracted"> & {
  size: number;
  pages: number;
  pipeline: string;
  method: string;
  updated: string;
  warnings: string[];
  sections: string[];
  lines: {
    page: number;
    section: string;
    text: string;
    heading: boolean;
    box: number[] | null;
  }[];
  findings: Finding[];
};
export function useLibrary() {
  const { user } = useAccount();
  const cache = useQueryClient();
  const key = ["resumes", user.email];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      try {
        return await request<Summary[]>(
          "/resumes",
          "GET",
          undefined,
          undefined,
          signal,
        );
      } catch (e) {
        if (e instanceof ApiError && e.status === 401)
          cache.setQueryData(["me"], null);
        throw e;
      }
    },
    retry: false,
  });
  async function action<T>(path: string, method: string, data?: unknown) {
    try {
      const value = await request<T>(path, method, data, user.csrf);
      if (method !== "GET")
        await Promise.all([
          cache.invalidateQueries({ queryKey: key }),
          cache.invalidateQueries({ queryKey: ["me"] }),
        ]);
      return value;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        cache.removeQueries({ queryKey: key });
        cache.setQueryData(["me"], null);
      }
      throw e;
    }
  }
  return { query, action };
}
export function failure(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 422)
      return "Could not read this document. Check the format, page count, encryption and text quality.";
    if (e.status === 409)
      return "Duplicate or changed record, or your library is full. Refresh and check your saved items.";
    if (e.status === 429) return "The analyzer is busy. Please retry shortly.";
  }
  return message(e);
}

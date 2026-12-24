import type { Layout, Snapshot } from "./documentLayout";
import type { Artifact } from "./LessonStudio";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "../api/client";
import { useAccount } from "../account";
export type Question = {
  topic: string;
  prompt: string;
  options: string[];
  score?: number;
  correct?: string;
  explanation?: string;
  sources?: string[];
  rubric?: Record<string, boolean>;
};
export type Fields = {
  body: string;
  manual_submission?: boolean;
  layout?: Layout;
  snapshots?: Snapshot[];
  artifact?: Artifact;
  ai_consent?: boolean;
  scope?: string;
  minutes?: number;
  tag: string;
  stage: string;
  due: string;
  link: string;
  related: string;
  frequency: string;
  offset: number;
  zone?: string;
  autosave?: boolean;
  limit: number;
  enabled: boolean;
  permit: boolean;
  versions?: string[];
  runs?: { at: number; result: string; status: string }[];
  next?: number;
  mode: string;
  level: string;
  finished: boolean;
  questions: Question[];
  responses: string[];
  flags: boolean[];
  score: number;
  deadline: number;
};
export type Entry = {
  id: string;
  title: string;
  kind: string;
  rev: number;
  created: number;
  modified: number;
  data: Fields;
};
export type Draft = Partial<Fields> & { title: string; kind: string };
export const date = (n: number) => new Date(n * 1000).toLocaleString();
export function useRecords() {
  const { user, notify } = useAccount(),
    cache = useQueryClient();
  const key = ["studio", user.email];
  const query = useQuery({
    queryKey: key,
    queryFn: () => request<Entry[]>("/studio"),
    refetchInterval: 60000,
  });
  const update = useMutation({
    mutationFn: ({
      path,
      method,
      value,
    }: {
      path: string;
      method: string;
      value?: unknown;
    }) => request<Entry>("/studio" + path, method, value, user.csrf),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
    onError: () =>
      notify("Could not save. Refresh to check for newer changes."),
  });
  function save(d: Draft, r?: Entry) {
    const {
      title,
      kind,
      body,
      tag,
      stage,
      due,
      link,
      related,
      frequency,
      offset,
      zone,
      autosave,
      enabled,
      permit,
      limit,
      layout,
      manual_submission,
    } = d;
    return update.mutateAsync({
      path: r ? "/" + r.id + "?rev=" + r.rev : "",
      method: r ? "PUT" : "POST",
      value: {
        title,
        kind,
        body,
        tag,
        stage,
        due,
        link,
        related,
        frequency,
        offset,
        zone,
        autosave,
        enabled,
        permit,
        limit,
        layout,
        manual_submission,
      },
    });
  }
  function remove(r: Entry) {
    if (confirm("Delete " + r.title + " and its history?"))
      update.mutate({ path: "/" + r.id + "?rev=" + r.rev, method: "DELETE" });
  }
  return { query, items: query.data || [], save, remove, update, user, notify };
}
export type Store = ReturnType<typeof useRecords>;
export { printNote } from "./documentLayout";

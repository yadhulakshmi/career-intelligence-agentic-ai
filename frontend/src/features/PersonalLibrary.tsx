import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { request, uploadBytes } from "../api/client";
import { useAccount } from "../account";
import { useLibrary } from "./library";
import type { Store } from "./records";

export type Indexed = {
  id: string;
  title: string;
  format: string;
  count: number;
  status: string;
  chunks?: { text: string; section: string; page: number | null }[];
};

export function usePersonalDocs(email: string) {
  return useQuery({
    queryKey: ["personal-library", email],
    queryFn: () => request<Indexed[]>("/personal/library"),
  });
}
export function DocumentPicker({
  docs,
  ids,
  change,
  label = "Selected documents",
}: {
  docs: Indexed[];
  ids: string[];
  change: (ids: string[]) => void;
  label?: string;
}) {
  return (
    <details>
      <summary>
        {label} · {ids.length}
      </summary>
      {docs.length === 0 && (
        <p>
          No indexed documents.{" "}
          <Link to="/app/personal-library">Open Personal Library</Link>
        </p>
      )}
      {docs.map((d) => (
        <label key={d.id}>
          <input
            type="checkbox"
            checked={ids.includes(d.id)}
            disabled={!ids.includes(d.id) && ids.length >= 4}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...ids, d.id]
                  : ids.filter((id) => id !== d.id),
              )
            }
          />{" "}
          {d.title} · {d.format.toUpperCase()}
        </label>
      ))}
    </details>
  );
}
export default function PersonalLibrary({ store }: { store: Store }) {
  const { user } = useAccount(),
    cache = useQueryClient(),
    docs = usePersonalDocs(user.email),
    library = useLibrary();
  const [id, select] = useState(""),
    [title, name] = useState(""),
    [type, choose] = useState("note"),
    [text, write] = useState(""),
    [file, setFile] = useState<File>(),
    [ref, setRef] = useState(""),
    [query, search] = useState(""),
    [filter, setFilter] = useState("all");
  const [memo, setMemo] = useState(""),
    [editing, edit] = useState("");
  const detail = useQuery({
    queryKey: ["personal-doc", user.email, id],
    queryFn: () => request<Indexed>("/personal/library/" + id),
    enabled: !!id,
  });
  const run = useMutation({
    mutationFn: async (action: string) => {
      if (action === "reindex")
        return request(
          "/personal/library/" + id + "/reindex",
          "POST",
          undefined,
          user.csrf,
        );
      if (action === "remove")
        return request(
          "/personal/library/" + id,
          "DELETE",
          undefined,
          user.csrf,
        );
      if (type === "upload" && file) {
        const ext = file.name.split(".").at(-1)?.toLowerCase() || "";
        return uploadBytes(
          "/personal/upload?" +
            new URLSearchParams({
              title: title.trim() || file.name.slice(0, 120),
              kind: ext,
            }),
          file,
          user.csrf,
        );
      }
      return request(
        "/personal/library",
        "POST",
        { title: title.trim(), kind: type, text, ref },
        user.csrf,
      );
    },
    onSuccess: async (_, action) => {
      if (action === "remove") select("");
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["personal-library", user.email] }),
        cache.invalidateQueries({ queryKey: ["personal-doc", user.email, id] }),
        cache.invalidateQueries({ queryKey: ["personal-graph", user.email] }),
      ]);
    },
  });
  const filtered = (docs.data || []).filter(
    (d) =>
      (filter === "all" || filter === d.format) &&
      d.title.toLowerCase().includes(query.toLowerCase()),
  );
  const memories = store.items.filter((r) => r.kind === "memory");
  const imported = ["resume", "document", "lesson"].includes(type);
  return (
    <>
      <p>
        Index selected files or notes locally. Conversations that already cited
        a deleted document keep the excerpt until you delete the conversation.
      </p>
      <div className="splitview">
        <section className="panel">
          <h2>Add material</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run.mutate("add");
            }}
          >
            <label>
              Source type
              <select
                value={type}
                onChange={(e) => {
                  choose(e.target.value);
                  setRef("");
                }}
              >
                {[
                  "note",
                  "project",
                  "upload",
                  "resume",
                  "lesson",
                  "document",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Library title
              <input
                required
                maxLength={120}
                value={title}
                onChange={(e) => name(e.target.value)}
              />
            </label>
            {type === "upload" ? (
              <label>
                Local file
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0])}
                />
              </label>
            ) : imported ? (
              <label>
                Import snapshot
                <select
                  value={ref}
                  required
                  onChange={(e) => setRef(e.target.value)}
                >
                  <option value="">Select an existing item</option>
                  {type === "resume"
                    ? library.query.data?.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.format.toUpperCase()} ·{" "}
                          {new Date(r.created).toLocaleDateString()}
                        </option>
                      ))
                    : store.items
                        .filter((r) => r.kind === type)
                        .map((r) => (
                          <option value={r.id} key={r.id}>
                            {r.title}
                          </option>
                        ))}
                </select>
              </label>
            ) : (
              <label>
                Text to index
                <textarea
                  required
                  maxLength={12000}
                  rows={6}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
            )}
            <button className="primary" disabled={run.isPending}>
              {run.isPending ? "Indexing locally…" : "Index document"}
            </button>
          </form>
          {run.isError && (
            <p role="alert">
              Indexing or update failed. Check for duplicate content, size
              limits, supported format or an empty document.
            </p>
          )}
          <p>
            Up to 16 documents and 30 chunks per document. Imports are editable
            at their original source and indexed here as snapshots.
          </p>
          <h3>Indexed material</h3>
          <label>
            Search titles
            <input value={query} onChange={(e) => search(e.target.value)} />
          </label>
          <label>
            Filter sources
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["all", ...new Set(docs.data?.map((d) => d.format) || [])].map(
                (f) => (
                  <option key={f}>{f}</option>
                ),
              )}
            </select>
          </label>
          {docs.isPending ? (
            <p>Loading library…</p>
          ) : docs.isError ? (
            <button onClick={() => void docs.refetch()}>Retry library</button>
          ) : !filtered.length ? (
            <p>No matching entries.</p>
          ) : (
            filtered.map((d) => (
              <button
                className="compare"
                aria-pressed={id === d.id}
                onClick={() => select(d.id)}
                key={d.id}
              >
                {d.title} · {d.count} excerpts
              </button>
            ))
          )}
        </section>
        <section className="panel">
          <h2>Evidence preview</h2>
          {detail.data ? (
            <>
              <h3>{detail.data.title}</h3>
              <p>
                {detail.data.format.toUpperCase()} · {detail.data.status}
              </p>
              <div className="actions">
                <button
                  disabled={run.isPending}
                  onClick={() => run.mutate("reindex")}
                >
                  Reindex
                </button>
                <button
                  disabled={run.isPending}
                  onClick={() => {
                    if (
                      confirm(
                        "Delete this indexed copy and its search vectors?",
                      )
                    )
                      run.mutate("remove");
                  }}
                >
                  Delete index
                </button>
              </div>
              {detail.data.chunks?.map((c, i) => (
                <details key={i}>
                  <summary>
                    {c.section}
                    {c.page != null ? " · Page " + c.page : ""} · Excerpt{" "}
                    {i + 1}
                  </summary>
                  <p>{c.text}</p>
                </details>
              ))}
              <div className="actions">
                {[
                  ["assistant", "Ask about this document"],
                  ["learning", "Generate lesson"],
                  ["exams", "Generate exam"],
                  ["interviews", "Practice from document"],
                ].map(([path, s]) => (
                  <Link
                    key={path}
                    to={"/app/" + path + "?doc=" + detail.data?.id}
                  >
                    {s} ↗
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <p>
              {detail.isFetching
                ? "Loading evidence…"
                : "Select an indexed document to inspect it."}
            </p>
          )}
        </section>
      </div>
      <section className="panel">
        <h2>Saved context</h2>
        <p>
          Keep short preferences, skill reminders or career goals. Select
          individual notes in the assistant to use them for a single question.
        </p>
        <label>
          Memory note
          <textarea
            maxLength={400}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
        </label>
        <button
          disabled={!memo.trim() || store.update.isPending}
          onClick={() =>
            void store
              .save(
                { kind: "memory", title: memo.trim().slice(0, 80), body: memo },
                memories.find((r) => r.id === editing),
              )
              .then(() => {
                setMemo("");
                edit("");
              })
              .catch(() => {})
          }
        >
          {editing ? "Update note" : "Save memory note"}
        </button>
        {memories.map((r) => (
          <div key={r.id}>
            <p>{r.data.body}</p>
            <button
              onClick={() => {
                setMemo(r.data.body);
                edit(r.id);
              }}
            >
              Edit memory
            </button>{" "}
            <button onClick={() => store.remove(r)}>Delete memory</button>
          </div>
        ))}
      </section>
    </>
  );
}

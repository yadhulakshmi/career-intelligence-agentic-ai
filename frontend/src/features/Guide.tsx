import { DocumentPicker, usePersonalDocs } from "./PersonalLibrary";
import { useRecords, printNote } from "./records";
import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { Button, LinearProgress } from "@mui/material";
import { request, message, streamReply } from "../api/client";
import { useAccount } from "../account";
type Edge = {
  a: string;
  b: string;
  rel: string;
  source?: string;
  confidence?: string;
};
type Doc = {
  id: string;
  title: string;
  text: string;
  url: string;
  kind: string;
  section?: string;
  page?: number | null;
};
type Knowledge = { nodes: Record<string, string>; edges: Edge[]; docs: Doc[] };
export function useKnowledge() {
  return useQuery({
    queryKey: ["knowledge"],
    queryFn: () => request<Knowledge>("/knowledge"),
    staleTime: 600000,
  });
}
function Note({ doc }: { doc: Doc }) {
  return (
    <div>
      <small>
        {doc.id} / {doc.kind}
      </small>
      <p>{doc.text}</p>
      {doc.url && (
        <a href={doc.url} target="_blank" rel="noreferrer">
          Open documentation ↗
        </a>
      )}
    </div>
  );
}
export function Graph({ owner }: { owner?: string } = {}) {
  const publicData = useKnowledge();
  const privateData = useQuery({
    queryKey: ["personal-graph", owner],
    enabled: !!owner,
    queryFn: () => request<Knowledge>("/personal/graph"),
  });
  const { data, error } = owner ? privateData : publicData;
  const [relationship, selectRelation] = useState("all");
  const [name, pick] = useState(owner ? "My career profile" : "Web Developer"),
    [term, search] = useState(""),
    [kind, filter] = useState("all"),
    [zoom, scale] = useState(1),
    [pos, move] = useState([0, 0]);
  const drag = useRef<number[] | null>(null);
  if (error) return <p role="alert">{message(error)}</p>;
  if (!data) return <LinearProgress />;
  const edges = data.edges.filter(
    (e) =>
      (e.a === name || e.b === name) &&
      (relationship === "all" || e.rel === relationship),
  );
  const other = (e: Edge) => (e.a === name ? e.b : e.a);
  const doc = data.docs.find((d) => d.title === name);
  function select(n: string) {
    pick(n);
    move([0, 0]);
    scale(1);
  }
  const visible = Object.keys(data.nodes).filter(
    (n) =>
      (kind === "all" || data.nodes[n] === kind) &&
      n.toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <div className="atlas">
      <div className="row">
        <input
          aria-label="Find node"
          placeholder="Find a role or skill"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Node type"
          value={kind}
          onChange={(e) => filter(e.target.value)}
        >
          {["all", ...new Set(Object.values(data.nodes))].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Explore node"
          value={visible.includes(name) ? name : ""}
          onChange={(e) => select(e.target.value)}
        >
          <option disabled value="">
            Select · {visible.length}
          </option>
          {visible.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      {owner && (
        <label>
          Relationship filter
          <select
            aria-label="Relationship filter"
            value={relationship}
            onChange={(e) => selectRelation(e.target.value)}
          >
            {["all", ...new Set(data.edges.map((e) => e.rel))].map((rel) => (
              <option key={rel}>{rel}</option>
            ))}
          </select>
        </label>
      )}
      <div className="studio">
        <div className="mapview">
          <div className="actions">
            <button
              aria-label="Zoom in"
              onClick={() => scale(Math.min(2, zoom + 0.2))}
            >
              ＋
            </button>
            <button
              aria-label="Zoom out"
              onClick={() => scale(Math.max(0.55, zoom - 0.2))}
            >
              −
            </button>
            <button onClick={() => select(name)}>Reset</button>
          </div>
          <svg
            viewBox="0 0 600 500"
            aria-label="Relationship map. Drag to pan or use the list below."
            onPointerDown={(e) => {
              if (
                e.target instanceof SVGCircleElement ||
                e.target instanceof SVGGElement ||
                e.target instanceof SVGTextElement
              )
                return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX - pos[0], e.clientY - pos[1]];
            }}
            onPointerMove={(e) => {
              if (drag.current)
                move([
                  e.clientX - drag.current[0],
                  e.clientY - drag.current[1],
                ]);
            }}
            onLostPointerCapture={() => (drag.current = null)}
          >
            <g
              transform={
                "translate(" +
                (300 + pos[0]) +
                " " +
                (250 + pos[1]) +
                ") scale(" +
                zoom +
                ")"
              }
            >
              {[...edges.slice(0, 10), null].map((e, i) => {
                const t = (2 * Math.PI * i) / Math.min(10, edges.length),
                  x = e ? Math.cos(t) * 195 : 0,
                  y = e ? Math.sin(t) * 188 : 0,
                  n = e ? other(e) : name;
                return (
                  <g key={i}>
                    {e && (
                      <line
                        x2={x}
                        y2={y}
                        stroke="#83b4a1"
                        strokeDasharray="4 5"
                      />
                    )}
                    <g
                      className="vertex"
                      transform={"translate(" + x + " " + y + ")"}
                      onClick={() => select(n)}
                    >
                      <title>{n}</title>
                      <circle
                        r={e ? 18 : 36}
                        fill={e ? "#bce8d5" : "#c4a36b"}
                      />
                      <circle r="6" fill="#102c28" />
                      <text
                        y={e ? 40 : 60}
                        textAnchor="middle"
                        fill="white"
                        fontSize={e ? 16 : 18}
                      >
                        {e && n.length > 12 ? n.slice(0, 10) + "…" : n}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          </svg>
          <sub>Drag to pan · First ten connections shown</sub>
        </div>
        <aside>
          <small>
            {data.nodes[name]} · {owner ? "Personal graph" : "Career explorer"}
          </small>
          <h2>{name}</h2>
          {doc && <Note doc={doc} />}
          <h3>{edges.length} relationships</h3>
          {edges.map((e) => (
            <button
              className="compare"
              key={JSON.stringify(e)}
              onClick={() => select(other(e))}
            >
              {e.a} <em>{e.rel}</em> {e.b} ↗{" "}
              {e.source && (
                <sub>
                  {e.source} · {e.confidence}
                </sub>
              )}
            </button>
          ))}
          <sub>
            Original study notes and curated role checklists grouped by O*NET
            family.
          </sub>
        </aside>
      </div>
    </div>
  );
}
type Turn = {
  evidence_selection?: boolean;
  question: string;
  answer: string;
  status: string;
  requests?: number;
  provider: string;
  citations: string[];
  hits: (Doc & { score: number; dense: number; bm25: number; rrf: number })[];
  links: Edge[];
  tools?: string[];
  facts?: string[];
  events: { agent: string; tool: string; result: string; ms: number }[];
};
type Data = {
  provider: string;
  model: string;
  configured: boolean;
  chats: { id: string; title: string; turns: Turn[] }[];
};
function emphasis(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index}>{part.slice(2, -2)}</strong>
      ) : part.startsWith("`") && part.endsWith("`") ? (
        <code key={index}>{part.slice(1, -1)}</code>
      ) : (
        part
      ),
    );
}
function Markdown({ text }: { text: string }) {
  const blocks = text.split(/(```[\s\S]*?(?:```|$))/);
  return (
    <div className="prose">
      {blocks.flatMap((block, i) => {
        if (block.startsWith("```"))
          return (
            <pre key={i}>
              <code>
                {block
                  .slice(3)
                  .replace(/^[\w+-]*\n/, "")
                  .replace(/```$/, "")}
              </code>
            </pre>
          );
        const lines = block.split("\n");
        const output = [];
        for (let j = 0; j < lines.length; j++) {
          const line = lines[j].trim(),
            key = i + "-" + j;
          if (!line) continue;
          if (
            line.startsWith("|") &&
            /^\s*\|[\s:-]+\|/.test(lines[j + 1] || "")
          ) {
            const cells = (row: string) =>
              row
                .trim()
                .replace(/^\||\|$/g, "")
                .split("|");
            const cols = cells(line),
              rows = [];
            j += 2;
            while (j < lines.length && lines[j].trim().startsWith("|"))
              rows.push(cells(lines[j++]));
            j--;
            output.push(
              <div className="lesson-table" key={key}>
                <table>
                  <thead>
                    <tr>
                      {cols.map((c, k) => (
                        <th key={k} scope="col">
                          {emphasis(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, k) => (
                      <tr key={k}>
                        {cols.map((_, m) => (
                          <td key={m}>{emphasis(r[m] || "")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>,
            );
          } else if (/^#{1,6} /.test(line))
            output.push(
              <h4 key={key}>{emphasis(line.replace(/^#+ /, ""))}</h4>,
            );
          else if (/^[-*] /.test(line)) {
            const items = [line.slice(2)];
            while (/^\s*[-*] /.test(lines[j + 1] || ""))
              items.push(lines[++j].trim().slice(2));
            output.push(
              <ul key={key}>
                {items.map((item, k) => (
                  <li key={k}>{emphasis(item)}</li>
                ))}
              </ul>,
            );
          } else output.push(<p key={key}>{emphasis(line)}</p>);
        }
        return output;
      })}
    </div>
  );
}
function Trace({ turn }: { turn: Turn }) {
  return (
    <div className="trace">
      {turn.events.map((e, i) => (
        <div key={i}>
          <small>
            0{i + 1} / {e.agent} · {e.ms} ms
          </small>
          <h3>{e.tool}</h3>
          <p>{e.result}</p>
        </div>
      ))}
    </div>
  );
}
export default function Guide({ slug }: { slug: string }) {
  const { user } = useAccount();
  const navState = useLocation().state;
  const [id, set] = useState(""),
    [question, write] = useState<string>(
      navState?.draft || new URLSearchParams(location.search).get("ask") || "",
    ),
    [personal, include] = useState(false),
    [remote, send] = useState(false),
    [kind, filter] = useState("all");
  const store = useRecords();
  const docs = usePersonalDocs(user.email);
  const selectedFromUrl = new URLSearchParams(location.search).get("doc");
  const [knowledgeScope, setScope] = useState(
    selectedFromUrl ? "personal" : "public",
  );
  const [documentIds, selectDocs] = useState<string[]>(
    selectedFromUrl ? [selectedFromUrl] : [],
  );
  const [documentFormat, setFormat] = useState("all");
  const [memoryIds, selectMemory] = useState<string[]>([]);
  const [personalGraph, includeGraph] = useState(false);
  const [graphView, setGraphView] = useState(false);
  const [privateConsent, allowPrivate] = useState(false);
  const requiresConsent =
    knowledgeScope !== "public" ||
    memoryIds.length > 0 ||
    personalGraph ||
    personal;
  const [provisional, setPreview] = useState("");
  const controller = useRef<AbortController | null>(null);
  const { data, error, refetch } = useQuery({
    queryKey: ["chats", user.email],
    queryFn: () => request<Data>("/chats"),
    enabled: slug !== "graph",
  });
  const chat = data?.chats.find((c) => c.id === id) || data?.chats.at(-1);
  const run = useMutation({
    mutationFn: async (op: string) => {
      const path = "/chats/" + chat?.id;
      if (op === "rename") {
        const title = prompt("Conversation title", chat?.title)?.trim();
        if (title) await request(path, "PUT", { title }, user.csrf);
      } else if (op === "delete") {
        if (confirm("Delete this conversation and saved evidence?"))
          await request(path, "DELETE", undefined, user.csrf);
      } else {
        let cid = chat?.id;
        if (!cid || op === "new") {
          cid = (
            await request<{ id: string }>(
              "/chats",
              "POST",
              { title: "Conversation " + ((data?.chats.length || 0) + 1) },
              user.csrf,
            )
          ).id;
          set(cid);
        }
        if (op === "ask") {
          controller.current = new AbortController();
          await streamReply(
            "/chats/" + cid + "/stream",
            {
              question,
              personal,
              remote,
              kind,
              agent: slug === "agents",
              scope: knowledgeScope,
              document_ids: knowledgeScope === "public" ? [] : documentIds,
              document_format: documentFormat,
              memory_ids: memoryIds,
              graph_context: personalGraph,
              private_consent: privateConsent,
            },
            user.csrf,
            controller.current.signal,
            setPreview,
          );
          write("");
        }
      }
    },
    onSettled: async () => {
      setPreview("");
      allowPrivate(false);
      send(false);
      include(false);
      await refetch();
    },
  });
  if (slug === "graph")
    return (
      <>
        <small>EXPLORER / 01</small>
        <h1>Knowledge Graph</h1>
        <div className="actions">
          <button aria-pressed={!graphView} onClick={() => setGraphView(false)}>
            Public graph
          </button>
          <button aria-pressed={graphView} onClick={() => setGraphView(true)}>
            Personal graph
          </button>
        </div>
        <Graph
          key={String(graphView)}
          owner={graphView ? user.email : undefined}
        />
      </>
    );
  if (error)
    return (
      <p role="alert">
        {message(error)} <button onClick={() => void refetch()}>Retry</button>
      </p>
    );
  if (!data) return <LinearProgress />;
  const agents = slug === "agents";
  return (
    <div className="guide">
      <small>INTELLIGENCE / {agents ? "EXECUTION LOG" : "RESEARCH"}</small>
      <h1>{agents ? "AI Agent Workspace" : "AI Career Assistant"}</h1>
      <div className="switchline">
        <small>Conversations</small>
        <select
          aria-label="History"
          disabled={run.isPending}
          value={chat?.id || ""}
          onChange={(e) => set(e.target.value)}
        >
          {!data.chats.length && (
            <option value="">Start your first conversation</option>
          )}
          {data.chats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {["new", "rename", "delete"].map((op) => (
          <button
            key={op}
            disabled={run.isPending || (!chat && op !== "new")}
            onClick={() => run.mutate(op)}
          >
            {op}
          </button>
        ))}
      </div>
      <div className="studio">
        <div>
          <form
            id="ask"
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              run.mutate("ask");
            }}
          >
            <small>
              {data.configured
                ? "Local search · Optional AI writing"
                : "Local search · Generation unavailable"}
            </small>
            <textarea
              aria-label="Career question"
              required
              minLength={3}
              maxLength={600}
              value={question}
              onChange={(e) => write(e.target.value)}
              placeholder="What should I learn before React?"
            />
            <div className="actions">
              {["Learn React", "Interview preparation", "Skill gaps"].map(
                (q) => (
                  <button
                    aria-label={q}
                    type="button"
                    key={q}
                    onClick={() => write(q)}
                  >
                    {q} ↗
                  </button>
                ),
              )}
            </div>
            <label>
              Search notes
              <select
                aria-label="Evidence filter"
                value={kind}
                onChange={(e) => filter(e.target.value)}
              >
                {["all", "technology", "skill", "role", "resource"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Knowledge scope
              <select
                aria-label="Knowledge scope"
                value={knowledgeScope}
                onChange={(e) => setScope(e.target.value)}
              >
                <option value="public">Public knowledge</option>
                <option value="personal">Personal documents</option>
                <option value="combined">Public and personal</option>
              </select>
            </label>
            {knowledgeScope !== "public" && (
              <>
                <DocumentPicker
                  docs={docs.data || []}
                  ids={documentIds}
                  change={(ids) => {
                    selectDocs(ids);
                    setFormat("all");
                  }}
                />
                <label>
                  Library format
                  <select
                    value={documentFormat}
                    onChange={(e) => setFormat(e.target.value)}
                  >
                    <option value="all">All formats</option>
                    {[...new Set((docs.data || []).map((d) => d.format))].map(
                      (f) => (
                        <option key={f}>{f}</option>
                      ),
                    )}
                  </select>
                </label>
              </>
            )}
            <label>
              <input
                type="checkbox"
                checked={personalGraph}
                onChange={(e) => includeGraph(e.target.checked)}
              />{" "}
              Include matching personal graph relationships
            </label>
            <details>
              <summary>Saved memory · {memoryIds.length} selected</summary>
              {store.items
                .filter((r) => r.kind === "memory")
                .map((r) => (
                  <label key={r.id}>
                    <input
                      type="checkbox"
                      checked={memoryIds.includes(r.id)}
                      disabled={
                        !memoryIds.includes(r.id) && memoryIds.length >= 5
                      }
                      onChange={(e) =>
                        selectMemory(
                          e.target.checked
                            ? [...memoryIds, r.id]
                            : memoryIds.filter((id) => id !== r.id),
                        )
                      }
                    />{" "}
                    {r.data.body}
                  </label>
                ))}
              <Link to="/app/personal-library">Manage memory ↗</Link>
            </details>
            {remote && requiresConsent && (
              <label>
                <input
                  type="checkbox"
                  checked={privateConsent}
                  onChange={(e) => allowPrivate(e.target.checked)}
                />{" "}
                Allow selected excerpts and personal context to be sent
                externally for this turn
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={personal}
                onChange={(e) => include(e.target.checked)}
              />{" "}
              Include recognized profile tools, résumé imports and derived gaps
            </label>
            <label>
              <input
                type="checkbox"
                disabled={!data.configured}
                checked={remote}
                onChange={(e) => send(e.target.checked)}
              />{" "}
              Send this question and selected context to the AI service once for
              generation
            </label>
            <sub>
              Use fictional details. Redaction is limited. Local history stores
              up to 12 chats with 20 turns each.
            </sub>
            <Button
              type="submit"
              variant="contained"
              disabled={
                run.isPending || (remote && requiresConsent && !privateConsent)
              }
            >
              {remote ? "Generate answer" : "Search locally"}
            </Button>
            {run.isPending && (
              <>
                <LinearProgress />
                <button
                  type="button"
                  onClick={() => controller.current?.abort()}
                >
                  Cancel response
                </button>
              </>
            )}
            {provisional && run.isPending && (
              <div role="status">
                <small>Draft · awaiting validation</small>
                <div className="papertext">{provisional}</div>
              </div>
            )}
            {run.error && (
              <p role="alert">
                {run.error.name === "AbortError"
                  ? "Response cancelled."
                  : "The response did not finish."}{" "}
                Your question is still available.
                <button type="button" onClick={() => run.mutate("ask")}>
                  Search locally again
                </button>
              </p>
            )}
          </form>
          {[...(chat?.turns || [])].reverse().map((t, i) => (
            <section className="turn" id={"turn-" + i} key={i}>
              <small>
                {t.provider === "Local evidence"
                  ? "Library excerpt"
                  : t.evidence_selection
                    ? "AI-selected excerpts"
                    : "Generated answer"}
              </small>
              <h3>{t.question}</h3>
              {t.provider === "Local evidence" &&
                t.status !== "Local search" && (
                  <p role="status">
                    {t.status.startsWith("Request blocked") ||
                    t.status.startsWith("Insufficient")
                      ? t.status
                      : t.status.includes("429") || t.status.includes("Rate")
                        ? "Generation limit reached. Try again later."
                        : "Generation could not be verified. Showing available local evidence."}
                  </p>
                )}
              {agents ? (
                <Trace turn={t} />
              ) : (
                <Markdown text={t.answer.replace(/\b[KDGPT]\d+\b/g, "")} />
              )}
              {t.hits.length > 0 && <h4>Sources and excerpts</h4>}
              {t.hits.map((h) => (
                <details key={h.id}>
                  <summary>
                    {h.title} {h.section && " · " + h.section}{" "}
                    {h.page != null && " · Page " + h.page}{" "}
                    {t.citations.includes(h.id) ? "· Cited" : ""}
                  </summary>
                  <p>{h.text}</p>
                  {h.url && (
                    <a href={h.url} target="_blank" rel="noreferrer">
                      Documentation ↗
                    </a>
                  )}
                </details>
              ))}
              <details>
                <summary>AI Transparency</summary>
                <p>
                  {t.provider} · {t.status} · {t.requests ?? "Unknown"} provider
                  requests
                </p>
                <p>{t.citations.join(", ")}</p>
                {t.hits.map((h) => (
                  <sub key={h.id}>
                    {h.id} · {h.title} · Dense {h.dense} · BM25 {h.bm25} · RRF{" "}
                    {h.rrf}
                  </sub>
                ))}
                {t.tools?.map((n, i) => (
                  <p key={i}>
                    T{i + 1} · {n}
                  </p>
                ))}
              </details>
              {t.answer && (
                <div className="desklinks">
                  <button
                    onClick={() => void navigator.clipboard.writeText(t.answer)}
                  >
                    Copy
                  </button>
                  <button onClick={() => printNote(t.question, t.answer)}>
                    Export PDF
                  </button>
                  <button
                    onClick={() =>
                      void store
                        .save({
                          kind: "lesson",
                          title: t.question.slice(0, 120),
                          body: t.answer,
                          tag: t.hits[0]?.title || "",
                        })
                        .then(() => store.notify("Saved to library"))
                        .catch(() => {})
                    }
                  >
                    Save lesson
                  </button>
                  <button
                    onClick={() =>
                      write(
                        "Explain " +
                          t.hits[0]?.title +
                          " with a practical example",
                      )
                    }
                  >
                    Follow up
                  </button>
                  <Link
                    to={
                      "/app/exams?topic=" +
                      encodeURIComponent(t.hits[0]?.title || "")
                    }
                  >
                    Take quiz
                  </Link>
                  <Link
                    to={
                      "/app/roadmap?topic=" +
                      encodeURIComponent(t.hits[0]?.title || "")
                    }
                  >
                    Plan study
                  </Link>
                  <Link
                    to={
                      "/app/learning?topic=" +
                      encodeURIComponent(t.hits[0]?.title || "")
                    }
                  >
                    Flashcards
                  </Link>
                  {["Helpful", "Needs work"].map((v) => (
                    <button
                      key={v}
                      onClick={() =>
                        void store
                          .save({
                            kind: "feedback",
                            title: v,
                            body: t.question,
                          })
                          .then(() => store.notify("Feedback saved locally"))
                          .catch(() => {})
                      }
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
              {t.links.length > 0 && (
                <details>
                  <summary>Graph evidence · {t.links.length}</summary>
                  {t.links.map((e, j) => (
                    <p key={j}>
                      {e.a} {e.rel} {e.b}
                    </p>
                  ))}
                </details>
              )}
              {t.facts?.map((f, j) => (
                <p key={j}>{f}</p>
              ))}
              <button onClick={() => write(t.question)}>
                Use question again
              </button>
            </section>
          ))}
        </div>
        <aside>
          <small>RESEARCH DESK</small>
          <h2>{agents ? "Tool activity" : "Follow the evidence"}</h2>
          {!agents && (
            <div className="research-index">
              <a href="#ask">Ask a question ↑</a>
              {chat?.turns
                .slice(-5)
                .reverse()
                .map((t, i) => (
                  <a href={"#turn-" + i} key={i}>
                    {t.question}
                  </a>
                ))}
              <Link to="/app/personal-library">Manage sources ↗</Link>
            </div>
          )}
          {chat?.turns.length ? (
            agents ? (
              <Trace turn={chat.turns.at(-1)!} />
            ) : (
              <>
                <p>
                  Open the references below each answer to see the study notes
                  and relationships used.
                </p>
                <details>
                  <summary>AI Transparency</summary>
                  <Trace turn={chat.turns.at(-1)!} />
                </details>
              </>
            )
          ) : (
            <p>
              Start a search to see real retrieval and verification events here.
              Local mode shows excerpts from original notes.
            </p>
          )}
          <Link to="/app/graph">Explore relationships ↗</Link>
        </aside>
      </div>
    </div>
  );
}

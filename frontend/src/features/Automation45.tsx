import { useEffect, useState } from "react";
import { Link } from "react-router";
import { downloadFile, request } from "../api/client";
import { useLibrary } from "./library";
import { Graph } from "./Guide";
import type { Entry, Store } from "./records";

export type Opening45 = {
  title: string;
  company_name: string;
  url: string;
  category: string;
  candidate_required_location: string;
  publication_date: string;
  job_type?: string;
  description?: string;
  retrieved_at?: number;
  stale?: boolean;
  source?: string;
};
const tools = [
  "discover",
  "match",
  "career",
  "gaps",
  "research",
  "learn",
  "interview",
  "resume",
  "application",
  "communication",
  "progress",
];
type Run = {
  objective: string;
  plan: string[];
  status: string;
  requests: number;
  planner: string;
  replan?: string;
  duration_ms?: number;
  error?: string;
  approval?: string;
  events: {
    agent: string;
    tool: string;
    status: string;
    ms: number;
    result: Record<string, unknown>;
    validation: string;
  }[];
};
type Package = {
  stage: string;
  expires: number;
  audit: { action: string; at: number }[];
  payload: {
    action: string;
    job: string;
    destination: string;
    recipient: string;
    subject: string;
    message: string;
    reason: string;
    attachments: { title: string; body: string; rev: number }[];
  };
};
export function CommandCenter({ store }: { store: Store }) {
  const [objective, write] = useState(""),
    [keywords, setKeywords] = useState(""),
    [allowed, pick] = useState(["research", "learn"]),
    [permit, permitRecords] = useState(false),
    [ai, allowAI] = useState(false),
    [busy, setBusy] = useState(false),
    [error, report] = useState("");
  const runs = store.items.filter((r) => r.kind === "agent45");
  const refresh = store.query.refetch;
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => void refresh(), 1500);
    return () => clearInterval(timer);
  }, [busy, refresh]);
  async function run() {
    setBusy(true);
    report("");
    try {
      await request(
        "/automation/agents",
        "POST",
        { objective, keywords, allowed, ai, consent: ai, permit },
        store.user.csrf,
      );
    } catch {
      report(
        "The workflow could not finish. Check the saved activity and retry with fewer tools.",
      );
    } finally {
      setBusy(false);
      allowAI(false);
      await refresh();
    }
  }
  return (
    <div className="splitview">
      <section className="panel">
        <h2>Delegate a career goal</h2>
        <label>
          Task objective
          <input
            value={objective}
            maxLength={120}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          Job keywords
          <input
            value={keywords}
            maxLength={200}
            onChange={(e) => setKeywords(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>Allowed tools · choose up to four</legend>
          {tools.map((t) => (
            <label key={t}>
              <input
                type="checkbox"
                checked={allowed.includes(t)}
                disabled={allowed.length >= 4 && !allowed.includes(t)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...allowed, t]
                      : allowed.filter((x) => x !== t),
                  )
                }
              />{" "}
              {t}
            </label>
          ))}
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={permit}
            onChange={(e) => permitRecords(e.target.checked)}
          />{" "}
          Allow the progress tool to read my records locally
        </label>
        <label>
          <input
            type="checkbox"
            checked={ai}
            onChange={(e) => allowAI(e.target.checked)}
          />{" "}
          Send this non-private objective to the AI planner to choose among
          these tools
        </label>
        <button
          className="primary"
          disabled={busy || !allowed.length || !objective.trim()}
          onClick={() => void run()}
        >
          {busy ? "Running workflow…" : "Run workflow"}
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
      <section className="panel">
        <h2>Execution history</h2>
        {!runs.length && <p>No workflows have run.</p>}
        {runs.map((r, i) => {
          const d = r.data as unknown as Run;
          return (
            <details key={r.id} open={i === 0 ? true : undefined}>
              <summary>
                {d.objective} · {d.status}
              </summary>
              <p>{d.plan.join(" → ") || "Plan pending"}</p>
              {d.error && <p role="status">{d.error}</p>}
              {d.events.map((e, j) => (
                <article key={j}>
                  <h3>
                    {e.agent} · {e.status}
                  </h3>
                  <p>
                    {e.tool} · {e.validation} · {e.ms} ms
                  </p>
                  <pre className="papertext">
                    {JSON.stringify(e.result, null, 2)}
                  </pre>
                  {typeof e.result.draft === "string" && (
                    <Link
                      to="/app/documents"
                      state={{ automationDraft: e.result.draft }}
                    >
                      Review draft in Document Studio
                    </Link>
                  )}
                </article>
              ))}
              {d.approval && <p>{d.approval}</p>}
              <details>
                <summary>AI Transparency</summary>
                <p>
                  Planner requests {d.requests} · {d.planner}.{" "}
                  {d.replan && "Replan: " + d.replan}{" "}
                  {d.duration_ms && d.duration_ms + " ms total"}
                </p>
              </details>
            </details>
          );
        })}
      </section>
    </div>
  );
}
export function ApplicationDesk({
  store,
  inbox = false,
}: {
  store: Store;
  inbox?: boolean;
}) {
  const [app, select] = useState(""),
    [action, choose] = useState("composer"),
    [recipient, address] = useState(""),
    [subject, title] = useState(""),
    [body, write] = useState(""),
    [reason, explain] = useState(""),
    [docs, pick] = useState<string[]>([]),
    [versions, setVersions] = useState<Record<string, number>>({}),
    [error, report] = useState(""),
    [busy, setBusy] = useState(false),
    [link, setLink] = useState("");
  const packages = store.items.filter((r) => r.kind === "package45");
  const applications = store.items.filter((r) => r.kind === "application");
  async function call(path: string, payload?: unknown) {
    setBusy(true);
    report("");
    setLink("");
    try {
      const r = await request<{ url?: string }>(
        "/automation/packages" + path,
        "POST",
        payload,
        store.user.csrf,
      );
      if (r.url && /^(mailto:|https:\/\/)/.test(r.url)) setLink(r.url);
    } catch {
      report(
        "The request needs a current approval or current document versions. Review the package and prepare a new one if details changed.",
      );
    } finally {
      await store.query.refetch();
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>{inbox ? "Exact action approvals" : "Application package"}</h2>
      <p>
        Choose a tracked role and inspect the message and saved versions before
        approval.
      </p>
      {!inbox && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void call("", {
              application: app,
              action,
              recipient,
              subject,
              message: body,
              reason,
              documents: docs,
              snapshots: Object.fromEntries(
                Object.entries(versions).filter(
                  ([id, n]) => docs.includes(id) && n >= 0,
                ),
              ),
            });
          }}
        >
          <label>
            Application
            <select
              aria-label="Application"
              required
              value={app}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Select a tracked application</option>
              {applications.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Action
            <select value={action} onChange={(e) => choose(e.target.value)}>
              <option value="composer">Prepare email composer</option>
              <option value="application page">
                Open official application page
              </option>
            </select>
          </label>
          {action === "composer" && (
            <label>
              Exact recipient
              <input
                required
                type="email"
                value={recipient}
                onChange={(e) => address(e.target.value)}
              />
            </label>
          )}
          <label>
            Subject
            <input
              required
              maxLength={120}
              value={subject}
              onChange={(e) => title(e.target.value)}
            />
          </label>
          <label>
            Complete message
            <textarea
              value={body}
              maxLength={12000}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            Reason
            <input
              required
              maxLength={120}
              value={reason}
              onChange={(e) => explain(e.target.value)}
            />
          </label>
          <fieldset>
            <legend>Document versions</legend>
            {store.items
              .filter((x) => x.kind === "document")
              .map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    checked={docs.includes(r.id)}
                    disabled={docs.length >= 3 && !docs.includes(r.id)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...docs, r.id]
                          : docs.filter((id) => id !== r.id),
                      )
                    }
                  />{" "}
                  {r.title} · revision {r.rev}
                  {docs.includes(r.id) && (
                    <select
                      aria-label={"Version for " + r.title}
                      value={versions[r.id] ?? -1}
                      onChange={(e) =>
                        setVersions({ ...versions, [r.id]: +e.target.value })
                      }
                    >
                      <option value={-1}>Current saved version</option>
                      {r.data.snapshots?.map((v, i) => (
                        <option value={i} key={i}>
                          {v.title || r.title} · previous version {i + 1}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              ))}
          </fieldset>
          <button className="primary" disabled={busy}>
            Prepare for approval
          </button>{" "}
          <Link to="/app/documents">Edit application documents ↗</Link>
        </form>
      )}
      <p>
        Approval unlocks one assisted handoff. A mail client opens a draft
        without attachments. Download reviewed attachments separately. Record a
        submission only after you complete it yourself.
      </p>
      {error && <p role="alert">{error}</p>}
      {link && (
        <a href={link} rel="noreferrer" target="_blank">
          Open approved destination ↗
        </a>
      )}
      {!packages.length && <p>No prepared packages.</p>}
      {packages.map((r) => {
        const d = r.data as unknown as Package;
        const p = d.payload;
        return (
          <details key={r.id}>
            <summary>
              {p.subject} · {d.stage}
            </summary>
            <p>
              {p.action} · {p.job} · expires{" "}
              {new Date(d.expires * 1000).toLocaleString()}
            </p>
            <p>Destination · {p.recipient || p.destination}</p>
            <p>Reason · {p.reason}</p>
            <h3>Personal information included</h3>
            <div className="papertext">{p.message || "No message"}</div>
            {p.attachments.map((doc, i) => (
              <details key={i}>
                <summary>
                  {doc.title} · revision {doc.rev}
                </summary>
                <div className="papertext">{doc.body}</div>
                <button
                  onClick={() =>
                    void downloadFile(
                      "/automation/packages/" + r.id + "/attachments/" + i,
                      doc.title,
                    ).catch(() => report("Download unavailable."))
                  }
                >
                  Download reviewed DOCX
                </button>
              </details>
            ))}
            <div className="actions">
              <button
                onClick={() => void navigator.clipboard.writeText(p.message)}
              >
                Copy message
              </button>
              {["Pending", "Approved"].includes(d.stage) &&
                ["Approve", "Reject", "Request changes", "Cancel"]
                  .filter((x) => x !== "Approve" || d.stage === "Pending")
                  .map((x) => (
                    <button
                      key={x}
                      disabled={busy}
                      onClick={() => {
                        if (
                          x !== "Approve" ||
                          confirm(
                            "Approve these exact details for one assisted handoff?",
                          )
                        )
                          void call("/" + r.id + "/decision", {
                            revision: r.rev,
                            decision: x,
                          });
                      }}
                    >
                      {x}
                    </button>
                  ))}
              {d.stage === "Approved" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void call("/" + r.id + "/handoff?rev=" + r.rev)
                  }
                >
                  Prepare approved handoff
                </button>
              )}
            </div>
            <p>{d.audit.map((e) => e.action).join(" → ")}</p>
          </details>
        );
      })}
    </section>
  );
}
export function Reports({ store }: { store: Store }) {
  return (
    <section className="panel">
      <h2>Weekly report</h2>
      <p>
        Summarize saved evidence from the last seven days and open the report in
        Document Studio.
      </p>
      <button
        onClick={() =>
          void request<Entry>(
            "/automation/reports",
            "POST",
            undefined,
            store.user.csrf,
          )
            .then(async () => {
              await store.query.refetch();
              store.notify("Weekly report saved");
            })
            .catch(() => store.notify("Report could not be prepared"))
        }
      >
        Generate weekly report
      </button>
    </section>
  );
}
export function DigitalTwin({ store }: { store: Store }) {
  const profile = store.user.profile;
  const tests = store.items.filter((r) => r.kind === "exam" && r.data.finished);
  return (
    <>
      <div className="splitview">
        <section className="panel">
          <h2>Confirmed and self-reported evidence</h2>
          <p>Target · {profile.target || "No target recorded"}</p>
          <p>
            Inventory ·{" "}
            {profile.skills
              .map((s) => s.name + " (" + s.level + ")")
              .join(", ") || "No confirmed skills"}
          </p>
          <p>Experience · {profile.role || "Not provided"}</p>
          <p>Study preference · {profile.format || "Not provided"}</p>
        </section>
        <section className="panel">
          <h2>Practice and next actions</h2>
          <p>
            {tests.length} completed assessments ·{" "}
            {store.items.filter((r) => r.kind === "interview44").length}{" "}
            interview sessions ·{" "}
            {store.items.filter((r) => r.kind === "application").length} tracked
            applications
          </p>
          <Link to="/app/simulate">Explore alternative careers ↗</Link>
          <br />
          <Link to="/app/roadmap">Review learning priorities ↗</Link>
        </section>
      </div>
      <Graph owner={store.user.email} />
      <Reports store={store} />
    </>
  );
}
export function MatchListing({ row, store }: { row: Opening45; store: Store }) {
  const library = useLibrary();
  const [resume, choose] = useState(""),
    [result, set] = useState<{
      matched: string[];
      missing_required: string[];
      missing_preferred: string[];
      similarity: number | null;
      evidence: Record<string, string>;
      suggested_roles: string[];
      target: string;
      experience: string;
    }>(),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  async function compare() {
    wait(true);
    report("");
    try {
      set(
        await request(
          "/automation/match",
          "POST",
          { listing: row.url, resume: resume || null },
          store.user.csrf,
        ),
      );
    } catch {
      report("Match unavailable. Check the listing and résumé selection.");
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Compare with my profile</summary>
      <label>
        Optional résumé evidence
        <select value={resume} onChange={(e) => choose(e.target.value)}>
          <option value="">Confirmed skills only</option>
          {library.query.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.format.toUpperCase()} ·{" "}
              {new Date(r.created).toLocaleDateString()}
            </option>
          ))}
        </select>
      </label>
      <button disabled={busy} onClick={() => void compare()}>
        {busy ? "Comparing…" : "Calculate match"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>
            Exact skill matches · {result.matched.join(", ") || "None found"}
          </p>
          <p>
            Required gaps ·{" "}
            {result.missing_required.join(", ") || "None extracted"} · Preferred
            gaps · {result.missing_preferred.join(", ") || "None extracted"}
          </p>
          <p>
            Cosine similarity · {result.similarity?.toFixed(3) ?? "No evidence"}{" "}
            · Target {result.target || "Not chosen"} · Experience{" "}
            {result.experience || "Not recorded"}
          </p>
          <p>Career model suggestions · {result.suggested_roles.join(", ")}</p>
          {Object.entries(result.evidence).map(([skill, line]) => (
            <blockquote key={skill}>
              {skill} · {line}
            </blockquote>
          ))}
          <p>
            Review extracted requirements against the listing before applying.
            Prioritize missing required skills first.
          </p>
        </>
      )}
    </details>
  );
}

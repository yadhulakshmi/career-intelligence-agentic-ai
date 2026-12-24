import {
  ApplicationDesk,
  CommandCenter,
  DigitalTwin,
  MatchListing,
  Reports,
  type Opening45,
} from "./Automation45";
import Interview44 from "./Interview44";
import PersonalLibrary from "./PersonalLibrary";
import { prerequisitePath, topicEvidence } from "./adaptive";
import { useKnowledge } from "./Guide";
import Documents from "./Documents";
import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { LinearProgress } from "@mui/material";
import {
  useRecords,
  type Entry,
  type Store,
  type Draft,
  date,
  printNote,
} from "./records";
import { Academy, ask } from "./Academy";
import { request } from "../api/client";
import type { Role } from "./Career";
const boards = [
  "Saved",
  "Preparing",
  "Awaiting approval",
  "Applied",
  "Interview scheduled",
  "Offer received",
  "Rejected",
  "Withdrawn",
  "Interview",
  "Offer",
  "Closed",
];
const now = () => new Date().toISOString().slice(0, 10);
function Simulator({ store }: { store: Store }) {
  const { data } = useQuery({
    queryKey: ["simulation", store.user.email, store.user.profile.skills],
    queryFn: () => request<{ roles: Role[] }>("/career"),
  });
  const { data: knowledge } = useKnowledge();
  const [comparison, compare] = useState(1);
  const [index, pick] = useState(0),
    [extra, add] = useState<string[]>([]);
  if (!data) return <p>Waiting for role evidence…</p>;
  const r = data.roles[index],
    known = store.user.profile.skills.map((s) => s.name);
  const missing = r.required.filter(
    (s) => !known.includes(s) && !extra.includes(s),
  );
  const matches = r.required.filter((s) => known.includes(s));
  const preferred = r.preferred.filter(
    (s) => !known.includes(s) && !extra.includes(s),
  );
  const other = data.roles[comparison] || r;
  const hours = store.user.profile.hours || 5;
  const pathways = missing.map((s) =>
    prerequisitePath(s, knowledge?.edges || []).join(" → "),
  );
  const report = [
    r.title,
    ...pathways,
    "Preferred gaps: " + preferred.join(", "),
    "Estimated weeks: " +
      Math.ceil((missing.length * 4 + preferred.length * 2) / hours),
  ].join("\n");
  return (
    <div className="splitview">
      <section className="panel">
        <small>COMPARE PATHS</small>
        {data.roles.map((role, i) => (
          <button
            key={role.title}
            className="compare"
            aria-pressed={index === i}
            onClick={() => pick(i)}
          >
            {role.title} · {Math.round(role.coverage * 100)}% weighted overlap
          </button>
        ))}
      </section>
      <section>
        <div className="folio">
          <small>SCENARIO / NO PROFILE CHANGES</small>
          <h2>{r.title}</h2>
          <progress
            value={r.required.length - missing.length}
            max={r.required.length}
          />
          <p>
            {missing.length} required gaps · {missing.length * 4} practice hours
            assuming four hours for an introduction to each tool.
          </p>
        </div>
        <div className="panel">
          <h3>Transferable tools</h3>
          {matches.join(", ") || "No confirmed core match yet."}
          <h3>Try adding a skill</h3>
          {r.required
            .filter((x) => !known.includes(x))
            .map((s) => (
              <button
                className="choice"
                key={s}
                aria-pressed={extra.includes(s)}
                onClick={() =>
                  add(
                    extra.includes(s)
                      ? extra.filter((x) => x !== s)
                      : [...extra, s],
                  )
                }
              >
                {s} ·{" "}
                {store.items.find(
                  (x) => x.kind === "exam" && x.title === s && x.data.finished,
                )?.data.score ?? "No assessment"}
              </button>
            ))}
          <h3>Compare with another role</h3>
          <label>
            Alternative role
            <select
              aria-label="Alternative role"
              value={comparison}
              onChange={(e) => compare(+e.target.value)}
            >
              {data.roles.map((item, i) => (
                <option key={item.title} value={i}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          {[r, other].map((item, i) => (
            <div key={i}>
              <p>
                {item.title} · {Math.round(item.coverage * 100)}% confirmed
                weighted overlap
              </p>
              <progress value={item.coverage} max={1} />
              <p>
                Family model signal {item.signal?.toFixed(2) ?? "Unavailable"} ·
                Strongest effects:{" "}
                {Object.entries(item.effects)
                  .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                  .slice(0, 3)
                  .map(([s, d]) => s + " " + d.toFixed(2))
                  .join(", ") || "None"}
              </p>
            </div>
          ))}
          <p>
            Self-reported levels ·{" "}
            {store.user.profile.skills
              .filter((s) => matches.includes(s.name))
              .map((s) => s.name + " (" + s.level + ")")
              .join(", ") || "None"}
            .
          </p>
          <p>
            Preferred gaps · {preferred.join(", ") || "None"}. Estimated{" "}
            {Math.ceil((missing.length * 4 + preferred.length * 2) / hours)}{" "}
            weeks at {hours} h/week, using four hours per core tool and two per
            preferred tool.
          </p>
          {pathways.map((path) => (
            <p key={path}>{path}</p>
          ))}
          <button
            onClick={() =>
              void store
                .save({
                  kind: "document",
                  title: r.title + " career plan",
                  tag: "Career development report",
                  stage: "Classic",
                  body: report,
                })
                .then(() => store.notify("Career plan saved"))
                .catch(() => {})
            }
          >
            Save career plan
          </button>
          <p>Core tool coverage measures checklist overlap only.</p>
          <Link
            to={ask(
              "Suggest a portfolio project and transition plan for " + r.title,
            )}
          >
            Plan a project ↗
          </Link>
        </div>
      </section>
    </div>
  );
}
type Opening = Opening45;
export function Openings({ store }: { store?: Store }) {
  const [search, filter] = useState("");
  const [role, pickRole] = useState(""),
    [location, pickLocation] = useState(""),
    [employment, pickEmployment] = useState(""),
    [experience, pickExperience] = useState(""),
    [since, pickSince] = useState(""),
    [workplace, pickWorkplace] = useState("Remote");
  const { data, error } = useQuery({
    queryKey: ["openings"],
    queryFn: () => request<Opening[]>("/studio/openings"),
    retry: false,
  });
  return (
    <section className="finish">
      <small>REMOTE JOBS / REMOTIVE</small>
      <h2>Discover opportunities</h2>
      <p>
        Source · <a href="https://remotive.com">Remotive</a>. Listings delayed
        by 24 hours. Verify eligibility on the listing.
      </p>
      <input
        placeholder="Search title, company, location or category"
        aria-label="Filter jobs"
        value={search}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="fieldgrid">
        <label>
          Target role
          <input value={role} onChange={(e) => pickRole(e.target.value)} />
        </label>
        <label>
          Location
          <input
            value={location}
            onChange={(e) => pickLocation(e.target.value)}
          />
        </label>
        <label>
          Experience keyword
          <input
            value={experience}
            onChange={(e) => pickExperience(e.target.value)}
          />
        </label>
        <label>
          Employment type
          <select
            value={employment}
            onChange={(e) => pickEmployment(e.target.value)}
          >
            {[
              "",
              ...new Set(
                (data || []).map((x) => x.job_type || "").filter(Boolean),
              ),
            ].map((v) => (
              <option key={v} value={v}>
                {v || "All types"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Published since
          <input
            type="date"
            value={since}
            onChange={(e) => pickSince(e.target.value)}
          />
        </label>
        <label>
          Workplace
          <select
            value={workplace}
            onChange={(e) => pickWorkplace(e.target.value)}
          >
            <option>Remote</option>
            <option>Hybrid</option>
            <option>Onsite</option>
          </select>
        </label>
      </div>
      {store && (
        <div className="actions">
          <button
            onClick={() =>
              void request(
                "/automation/searches",
                "POST",
                {
                  title: role || search || "Remote jobs",
                  keywords: search,
                  role,
                  location,
                  experience,
                  employment,
                  since,
                },
                store.user.csrf,
              )
                .then(() => store.query.refetch())
                .catch(() => store.notify("Search could not be saved"))
            }
          >
            Save remote search
          </button>
          {store.items
            .filter((r) => r.kind === "search45")
            .map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  const d = r.data as unknown as {
                    keywords: string;
                    role: string;
                    location: string;
                    experience: string;
                    employment: string;
                    since: string;
                  };
                  filter(d.keywords);
                  pickRole(d.role);
                  pickLocation(d.location);
                  pickExperience(d.experience);
                  pickEmployment(d.employment);
                  pickSince(d.since);
                  pickWorkplace("Remote");
                }}
              >
                {r.title} ↗
              </button>
            ))}
        </div>
      )}
      {workplace !== "Remote" ? (
        <p>
          Remotive supplies remote listings. No verified{" "}
          {workplace.toLowerCase()} feed is connected.
        </p>
      ) : error ? (
        <p>Feed unavailable. Browse Remotive directly.</p>
      ) : !data ? (
        <LinearProgress />
      ) : (
        data
          .filter(
            (x) =>
              search
                .toLowerCase()
                .split(/\s+/)
                .every((t) =>
                  (
                    x.title +
                    " " +
                    x.company_name +
                    " " +
                    x.category +
                    " " +
                    (x.description || "")
                  )
                    .toLowerCase()
                    .includes(t),
                ) &&
              role
                .toLowerCase()
                .split(/\s+/)
                .every((t) =>
                  (x.title + " " + x.category).toLowerCase().includes(t),
                ) &&
              x.candidate_required_location
                .toLowerCase()
                .includes(location.toLowerCase()) &&
              x.title.toLowerCase().includes(experience.toLowerCase()) &&
              (!employment || x.job_type === employment) &&
              (!since || x.publication_date.slice(0, 10) >= since),
          )
          .map((x) => (
            <article key={x.url} className="panel">
              <small>
                {x.company_name} · {x.publication_date.slice(0, 10)} · Remotive{" "}
                {x.stale ? "· Stale snapshot" : ""}
              </small>
              <h3>{x.title}</h3>
              <p>
                {x.candidate_required_location} · {x.category}{" "}
                {x.job_type && " · " + x.job_type}
              </p>
              <div className="actions">
                <a href={x.url} rel="noreferrer" target="_blank">
                  View on Remotive ↗
                </a>
                {store && (
                  <button
                    disabled={store.items.some((r) => r.data.link === x.url)}
                    onClick={() =>
                      void store
                        .save({
                          title: x.title.slice(0, 120),
                          kind: "application",
                          stage: "Saved",
                          tag: x.company_name.slice(0, 200),
                          link: x.url,
                        })
                        .catch(() => {})
                    }
                  >
                    Save to tracker
                  </button>
                )}
              </div>
              {store && <MatchListing row={x} store={store} />}
            </article>
          ))
      )}
    </section>
  );
}
function Manager({ store, kind }: { store: Store; kind: string }) {
  const list = store.items.filter((r) => r.kind === kind);
  const init: Draft = {
    kind,
    title: "",
    tag: kind === "task" ? "Research" : "",
    stage: kind === "application" ? "Saved" : "Open",
    offset: -new Date().getTimezoneOffset(),
    zone:
      kind === "task" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "",
    frequency: "Once",
    limit: 5,
    enabled: false,
  };
  const [d, set] = useState(init),
    [r, edit] = useState<Entry>();
  const patch = (fields: Partial<Draft>) => set({ ...d, ...fields });
  function reset() {
    set(init);
    edit(undefined);
  }
  function input(
    label: string,
    key: "title" | "body" | "tag" | "due" | "link",
    type = "text",
  ) {
    const value = d[key] || "";
    return (
      <label>
        {label}
        {key === "body" ? (
          <textarea
            rows={5}
            maxLength={12000}
            value={value}
            onChange={(e) => patch({ body: e.target.value })}
          />
        ) : (
          <input
            aria-label={label}
            type={type}
            maxLength={key === "title" ? 120 : 200}
            required={key === "title" || kind === "task"}
            value={
              type === "datetime-local" && value
                ? new Date(
                    (Number(value) + (d.zone ? 0 : d.offset || 0) * 60) * 1000,
                  )
                    .toISOString()
                    .slice(0, 16)
                : value
            }
            onChange={(e) =>
              patch({
                [key]:
                  type === "datetime-local" && e.target.value
                    ? String(
                        Date.parse(e.target.value + "Z") / 1000 -
                          (d.zone ? 0 : d.offset || 0) * 60,
                      )
                    : e.target.value,
              })
            }
          />
        )}
      </label>
    );
  }
  const task = kind === "task",
    approval = kind === "approval",
    app = kind === "application";
  function card(x: Entry) {
    const v = x.data;
    return (
      <article key={x.id} className="panel">
        <small>{x.title}</small>
        <h3>
          {v.tag} · {task ? (v.enabled ? "Scheduled" : "Paused") : v.stage}
        </h3>
        <div className="papertext">{v.body}</div>
        {v.due && (
          <p>
            {task
              ? v.next
                ? date(v.next) + " · Device time"
                : "No remaining run"
              : v.due}
          </p>
        )}
        {v.link.startsWith("https://") && (
          <a href={v.link} target="_blank" rel="noreferrer">
            Open source ↗
          </a>
        )}
        {v.related && (
          <p>
            Document ·{" "}
            {store.items.find((doc) => doc.id === v.related)?.title ||
              "Removed"}
          </p>
        )}
        {app && (
          <label>
            Move application
            <select
              aria-label="Move application"
              value={v.stage}
              onChange={(e) => {
                const stage = e.target.value;
                if (
                  stage === "Applied" &&
                  !confirm("Record an application you manually submitted?")
                )
                  return;
                void store
                  .save(
                    {
                      ...v,
                      kind,
                      title: x.title,
                      stage,
                      manual_submission: stage === "Applied",
                    },
                    x,
                  )
                  .catch(() => {});
              }}
            >
              {boards.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
        )}
        {kind === "goal" && (
          <button
            onClick={() =>
              void store
                .save(
                  {
                    ...v,
                    kind,
                    title: x.title,
                    stage: v.stage === "Done" ? "Open" : "Done",
                  },
                  x,
                )
                .catch(() => {})
            }
          >
            Toggle completion
          </button>
        )}
        {task && (
          <>
            <div className="actions">
              <button
                onClick={() =>
                  void store
                    .save(
                      {
                        ...v,
                        kind,
                        title: x.title,
                        enabled: !v.enabled,
                        due: v.due,
                      },
                      x,
                    )
                    .catch(() => {})
                }
              >
                {v.enabled ? "Pause" : "Resume"}
              </button>
              <button
                disabled={store.update.isPending}
                onClick={() =>
                  store.update.mutate({
                    path: "/" + x.id + "/run?rev=" + x.rev,
                    method: "POST",
                  })
                }
              >
                {v.runs?.at(-1)?.status === "Failed" ? "Retry now" : "Run now"}
              </button>
            </div>
            {v.runs?.map((run, i) => (
              <details key={i}>
                <summary>
                  {run.status} · {date(run.at)}
                </summary>
                <div className="papertext">{run.result}</div>
              </details>
            ))}
          </>
        )}
        {approval && v.stage === "Pending" && (
          <button
            onClick={() => {
              if (
                confirm("Approve this exact local draft? Nothing will be sent.")
              )
                store.update.mutate({
                  path: "/" + x.id + "/approve?rev=" + x.rev,
                  method: "POST",
                });
            }}
          >
            Approve draft
          </button>
        )}
        <div className="actions">
          <button
            onClick={() => {
              edit(x);
              set({ ...v, kind, title: x.title });
              window.scrollTo(0, 0);
            }}
          >
            Edit
          </button>
          <button onClick={() => store.remove(x)}>Delete</button>
        </div>
      </article>
    );
  }
  return (
    <>
      <div className="splitview">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            void store
              .save(d, r)
              .then(reset)
              .catch(() => {});
          }}
        >
          {input("Title", "title")}
          {task ? (
            <>
              <label>
                Allowed tool
                <select
                  aria-label="Allowed tool"
                  value={d.tag}
                  onChange={(e) => patch({ tag: e.target.value })}
                >
                  {[
                    "Research",
                    "Revision",
                    "Progress",
                    "Follow-up",
                    "Discover jobs",
                    "Weekly report",
                    "Learning plan",
                    "Interview practice",
                    "Application checklist",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Repeat
                <select
                  value={d.frequency}
                  onChange={(e) => patch({ frequency: e.target.value })}
                >
                  {["Once", "Daily", "Weekly", "Monthly"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Schedule timezone
                <select
                  aria-label="Schedule timezone"
                  value={d.zone || ""}
                  onChange={(e) => {
                    const zone = e.target.value;
                    const wall =
                      Number(d.due) + (d.zone ? 0 : d.offset || 0) * 60;
                    patch({
                      zone,
                      due: d.due
                        ? String(wall - (zone ? 0 : d.offset || 0) * 60)
                        : "",
                    });
                  }}
                >
                  <option value="">Fixed UTC offset</option>
                  {[
                    ...new Set([
                      d.zone,
                      init.zone,
                      "UTC",
                      ...Intl.supportedValuesOf("timeZone"),
                    ]),
                  ]
                    .filter(Boolean)
                    .map((zone) => (
                      <option key={zone}>{zone}</option>
                    ))}
                </select>
              </label>
              {input("Start at scheduled local time", "due", "datetime-local")}
              {!d.zone && (
                <label>
                  Schedule offset from UTC (minutes)
                  <input
                    type="number"
                    min={-840}
                    max={840}
                    value={d.offset}
                    onChange={(e) => patch({ offset: +e.target.value })}
                  />
                </label>
              )}
              <label>
                Run limit
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={d.limit}
                  onChange={(e) => patch({ limit: +e.target.value })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={!!d.permit}
                  onChange={(e) => patch({ permit: e.target.checked })}
                />{" "}
                Permit this tool to read my local attempts or tracker
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={!!d.enabled}
                  onChange={(e) => patch({ enabled: e.target.checked })}
                />{" "}
                Enable schedule
              </label>
            </>
          ) : (
            <>
              {input(
                app ? "Company" : approval ? "Recipient" : "Milestone",
                "tag",
              )}
              {!approval &&
                input(
                  app ? "Interview or follow-up date" : "Due date",
                  "due",
                  "date",
                )}
              {app && input("Source URL", "link", "url")}
            </>
          )}
          {input(
            task
              ? "Research query or objective"
              : approval
                ? "Exact message and document text"
                : "Notes",
            "body",
          )}
          {app && (
            <label>
              Associated document
              <select
                value={d.related || ""}
                onChange={(e) => patch({ related: e.target.value })}
              >
                <option value="">None</option>
                {store.items
                  .filter((x) => x.kind === "document")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button className="primary" disabled={store.update.isPending}>
            Save {kind}
          </button>{" "}
          <button type="button" onClick={reset}>
            Clear
          </button>
        </form>
        <aside className="folio">
          <small>{list.length} RECORDS</small>
          <h2>
            {task
              ? "Scheduled local work"
              : approval
                ? "Review before sharing"
                : app
                  ? "Track each decision"
                  : "One milestone at a time"}
          </h2>
          <p>
            {task
              ? "Keep the backend running. Named zones follow daylight saving. A skipped time moves forward by the clock change. Repeated times use the first occurrence. Research uses public notes. Other tools use local records only, with permission. No messages are sent."
              : approval
                ? "Approvals record review only. Changes reset approval. Submit manually through the employer’s site."
                : app
                  ? "Use the listing to apply manually. Update the stage after you verify submission."
                  : "Set a measurable outcome and deadline. Review evidence before marking complete."}
          </p>
        </aside>
      </div>
      {app ? (
        <div className="board">
          {boards.map((b) => (
            <section key={b}>
              <h3>{b}</h3>
              {list.filter((x) => x.data.stage === b).map(card)}
            </section>
          ))}
        </div>
      ) : (
        list.map(card)
      )}
    </>
  );
}
function Progress({ store }: { store: Store }) {
  const [days, set] = useState(7);
  const [snapshot] = useState(() => Date.now());
  const list = store.items.filter(
    (x) => x.modified > snapshot / 1000 - days * 86400,
  );
  const summary = [
    "lesson",
    "exam",
    "document",
    "application",
    "goal",
    "task",
  ].map((k) => [k, list.filter((x) => x.kind === k).length] as const);
  const attempts = list.filter((x) => x.kind === "exam" && x.data.finished);
  const evidence = topicEvidence(attempts);
  const report =
    summary.map(([k, n]) => k + " · " + n).join("\n") +
    "\n" +
    attempts
      .map((x) => x.title + " " + x.data.mode + " · " + x.data.score + "%")
      .join("\n");
  return (
    <>
      <div className="actions">
        <button onClick={() => set(7)}>Weekly</button>
        <button onClick={() => set(30)}>Monthly</button>
        <button onClick={() => printNote("Activity report", report)}>
          Export PDF
        </button>
        <button
          onClick={() =>
            void store
              .save({
                kind: "document",
                title: "Learning activity · " + days + " days",
                body: report,
                tag: "Learning progress report",
                stage: "Classic",
              })
              .then(() =>
                store.notify("Learning report saved in Document Studio"),
              )
              .catch(() => {})
          }
        >
          Save editable report
        </button>
      </div>
      <div className="ledger">
        {summary.map(([k, n]) => (
          <div key={k}>
            <strong>{n}</strong>
            {k}
          </div>
        ))}
      </div>
      <div className="splitview">
        <section className="panel">
          <h3>Topic performance</h3>
          {!evidence.topics.size && (
            <p>Finish an assessment to see topic trends.</p>
          )}
          {[...evidence.topics].map(([topic, t]) => (
            <div key={topic}>
              <Link to={"/app/learning?topic=" + encodeURIComponent(topic)}>
                {topic}
              </Link>
              <p>
                {Math.round(t.points / t.questions)}% mean · {t.misses}/
                {t.questions} below 70 · {t.attempts} attempts
              </p>
              <progress max={100} value={t.points / t.questions} />
            </div>
          ))}
        </section>
        <section className="panel">
          <h3>Assessment timeline and milestones</h3>
          {[...evidence.exams].reverse().map((a) => (
            <p key={a.id}>
              {date(a.modified)} · {a.title} · {a.data.score}%{" "}
              <progress max={100} value={a.data.score} />
            </p>
          ))}
          {store.items
            .filter((x) => x.kind === "goal" || x.kind === "roadmap")
            .map((x) => (
              <p key={x.id}>
                {x.title} ·{" "}
                {x.kind === "goal"
                  ? x.data.stage
                  : (+x.data.stage || 0) +
                    " of " +
                    x.data.body.split("\n").length +
                    " completed"}
              </p>
            ))}
        </section>
      </div>
      <h3>Last {days} days · records by latest edit</h3>
      <div className="heat">
        {Array.from({ length: days }, (_, i) => {
          const day = new Date(snapshot - (days - 1 - i) * 86400000)
              .toISOString()
              .slice(0, 10),
            count = list.filter((x) =>
              new Date(x.modified * 1000).toISOString().startsWith(day),
            ).length;
          return (
            <span
              key={day}
              title={day + " · " + count}
              className={count ? "lit" : ""}
            >
              {count}
            </span>
          );
        })}
      </div>
      <div className="splitview">
        <article className="panel">
          <h3>Practice evidence</h3>
          {!attempts.length && <p>Finish a quiz to see assessment results.</p>}
          {attempts.map((x) => (
            <p key={x.id}>
              {x.title} · {x.data.mode}{" "}
              <progress value={x.data.score} max={100} /> {x.data.score}%
            </p>
          ))}
        </article>
        <article className="panel">
          <h3>Reminders and events</h3>
          {store.items
            .filter(
              (x) =>
                x.data.due &&
                x.kind !== "task" &&
                x.data.due <= now() &&
                x.data.stage !== "Done",
            )
            .map((x) => (
              <p key={x.id}>Due · {x.title}</p>
            ))}
          {list.map((x) => (
            <p key={x.id}>
              {date(x.modified)} · {x.title} {x.data.runs?.at(-1)?.status}
            </p>
          ))}
        </article>
      </div>
    </>
  );
}
export default function Finish({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const store = useRecords();
  return (
    <div className="finish">
      <small>CAREER WORKSPACE / {slug.toUpperCase()}</small>
      <h1>{title}</h1>
      {store.query.error ? (
        <button onClick={() => void store.query.refetch()}>
          Retry workspace
        </button>
      ) : store.query.isPending ? (
        <LinearProgress />
      ) : slug === "command" ? (
        <CommandCenter store={store} />
      ) : slug === "digital-twin" ? (
        <DigitalTwin store={store} />
      ) : slug === "documents" ? (
        <Documents store={store} />
      ) : slug === "simulate" ? (
        <Simulator store={store} />
      ) : slug === "discover" ? (
        <Openings store={store} />
      ) : slug === "progress" ? (
        <>
          <Progress store={store} />
          <Reports store={store} />
        </>
      ) : slug === "personal-library" ? (
        <PersonalLibrary store={store} />
      ) : slug === "interviews" ? (
        <>
          <Interview44 store={store} />
          <details>
            <summary>Previous interview and written practice</summary>
            <Academy slug={slug} store={store} />
          </details>
        </>
      ) : ["learning", "roadmap", "exams"].includes(slug) ? (
        <Academy slug={slug} store={store} />
      ) : (
        <>
          {slug === "applications" && <ApplicationDesk store={store} />}{" "}
          {slug === "approvals" && <ApplicationDesk store={store} inbox />}
          {slug === "tasks" && (
            <section className="panel">
              <h2>Upcoming executions</h2>
              {store.items
                .filter(
                  (r) => r.kind === "task" && r.data.enabled && r.data.next,
                )
                .sort((a, b) => (a.data.next || 0) - (b.data.next || 0))
                .map((r) => (
                  <p key={r.id}>
                    {date(r.data.next || 0)} · {r.title} ·{" "}
                    {r.data.zone || "UTC offset " + r.data.offset + " min"}
                  </p>
                ))}
              {store.items
                .filter(
                  (r) =>
                    r.kind === "task" &&
                    r.data.runs?.at(-1)?.status === "Failed",
                )
                .map((r) => (
                  <p role="status" key={r.id}>
                    {r.title} · Last run failed
                  </p>
                ))}
            </section>
          )}
          <Manager
            store={store}
            kind={
              (
                {
                  tasks: "task",
                  goals: "goal",
                  applications: "application",
                  approvals: "approval",
                } as Record<string, string>
              )[slug]
            }
          />
        </>
      )}
    </div>
  );
}

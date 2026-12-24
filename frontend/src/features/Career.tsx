import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button, LinearProgress } from "@mui/material";
import { ArrowUpRight, ArrowRight, Check, Compass, Plus } from "lucide-react";
import { useAccount } from "../account";
import { request, message } from "../api/client";
import { useLibrary, failure } from "./library";

type Target = { title: string; required: string[]; preferred: string[] };
export type Role = Target & {
  family: string;
  coverage: number;
  signal: number | null;
  effects: Record<string, number>;
};
export type Job = Target & {
  id: string;
  created: string;
  description: string;
  matched: string[];
  similarity: number | null;
  neighbors: Record<string, [string, number]>;
  evidence: Record<string, string>;
};
type Metric = { accuracy: number; f1: number; top3: number };
type Model = {
  version: string;
  selected: string;
  features: number;
  importance: [string, number][];
  models: Record<string, { test: Metric; validation: Metric }>;
  data: { records: number };
};
type Result = {
  roles: Role[];
  inputs: string[];
  ignored: string[];
  top: string[];
};
function useData<T>(path: string, enabled = true) {
  const { user } = useAccount();
  return useQuery({
    queryKey: [
      path,
      user.email,
      path === "/career" ? user.profile.skills : null,
    ],
    queryFn: ({ signal }) =>
      request<T>(path, "GET", undefined, undefined, signal),
    enabled,
  });
}
function Meter({ value }: { value: number }) {
  return (
    <span className="meter">
      <i style={{ width: value * 100 + "%" }} />
    </span>
  );
}
const fmt = (x: number) => x.toFixed(3);
export function Focus() {
  const { data } = useData<Result>("/career");
  if (!data?.roles?.length) return null;
  return (
    <Link className="focus" to="/app/recommendations">
      <Compass />
      <div>
        <small>ROLE DISCOVERY</small>
        <h3>
          {data.top.join("  ·  ") || "Add skills to discover aligned roles"}
        </h3>
      </div>
      <ArrowUpRight />
    </Link>
  );
}
function Recommendations({ data }: { data: Result }) {
  return (
    <>
      <p>
        Only roles with a confirmed skill in common appear here. Weighted
        coverage counts required skills twice. It supplies 65% of the rank, with
        35% from the occupational family model.
      </p>
      <div className="folio">
        <small>MODEL INPUTS</small>
        <h3>{data.inputs.join(" · ") || "No recognized model inputs"}</h3>
        <p>
          {data.inputs.length
            ? "Family scores are uncalibrated."
            : "Only skill overlap is available."}{" "}
          {data.ignored.length > 0 &&
            "Used for overlap only — " + data.ignored.join(", ")}
        </p>
      </div>
      {!data.top.length && (
        <Link to="/app/skills">Review your inventory →</Link>
      )}
      {data.roles
        .filter((r) => data.top.includes(r.title))
        .map((r, i) => (
          <article className="role" key={r.title}>
            <strong>0{i + 1}</strong>
            <div>
              <small>{r.family}</small>
              <h2>{r.title}</h2>
              <p>
                Weighted coverage {Math.round(r.coverage * 100)}% · Family score{" "}
                {r.signal === null ? "unavailable" : fmt(r.signal)}
              </p>
              <Meter value={r.coverage} />
              <GapRows target={r} compact />
              {r.signal !== null && (
                <details>
                  <summary>What influenced the model?</summary>
                  <p>
                    Family score minus its value with each skill removed.
                    Positive values support this family. These effects depend on
                    your other inputs.
                  </p>
                  {Object.entries(r.effects).map(([s, x]) => (
                    <span className="effect" key={s}>
                      {s} {x > 0 ? "+" : ""}
                      {fmt(x)}
                    </span>
                  ))}
                </details>
              )}
            </div>
            <Link
              aria-label={"Compare " + r.title}
              to={"/app/gaps?role=" + encodeURIComponent(r.title)}
            >
              <ArrowUpRight />
            </Link>
          </article>
        ))}
      <Link to="/app/transparency">Explore model evidence →</Link>
    </>
  );
}
function Transparency({ model: m }: { model: Model }) {
  return (
    <>
      <div className="folio">
        <small>LOCAL MODEL / {m.version}</small>
        <h2>{m.selected} · Five families</h2>
        <p>
          {m.data.records} occupational profiles · {m.features} binary
          technology features · two hidden layers (48 and 16). Selection uses
          validation macro F1.
        </p>
      </div>
      <section className="panel">
        <h3>Held-out performance</h3>
        {Object.entries(m.models).map(([name, { test: t, validation: v }]) => (
          <div key={name} className="bench">
            <b>
              {name} · F1 {fmt(t.f1)}
            </b>
            <Meter value={t.f1} />
            <sub>
              Validation F1 {fmt(v.f1)} · Accuracy {fmt(t.accuracy)} · Top 3{" "}
              {fmt(t.top3)}
            </sub>
          </div>
        ))}
      </section>
      <section className="panel">
        <h3>Global importance</h3>
        <p>
          Mean drop in validation macro F1 across five permutations per
          technology. Correlated tools can mask each other. Importance does not
          establish causality.
        </p>
        {m.importance.map(([name, x]) => (
          <span className="effect" key={name}>
            {name} {fmt(x)}
          </span>
        ))}
      </section>
      <p>
        Adapted from the{" "}
        <a href="https://www.onetcenter.org/database.html">
          O*NET 29.3 Database
        </a>
        , National Center for O*NET Development, U.S. Department of Labor, ETA ·{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. US
        tool lists are much denser than personal profiles. Test results cover 49
        occupations. Specific role checklists are editorial. No hiring or
        proficiency predictions.
      </p>
    </>
  );
}
function GapRows({
  target,
  compact = false,
}: {
  target: Target;
  compact?: boolean;
}) {
  const { user } = useAccount();
  const skills = user.profile.skills;
  const job = "evidence" in target ? (target as Job) : null;
  const list = [...target.required, ...target.preferred];
  const has = (s: string) =>
    skills.find((x) => x.name.toLowerCase() === s.toLowerCase());
  const missing = list.filter((s) => !has(s));
  if (compact) return <p>Shared skills · {list.filter(has).join(", ")}</p>;
  if (!list.length)
    return (
      <p>
        No recognized skills. Try listing specific tools under Required and
        Preferred.
      </p>
    );
  return (
    <>
      <h3>
        {list.length - missing.length} of {list.length} confirmed now
      </h3>
      <Meter value={1 - missing.length / list.length} />
      <p>
        {missing.length
          ? "Practice " +
            missing[0] +
            " first in a small project. Required gaps come before preferred gaps, then list order."
          : "All listed skills are in your inventory."}
      </p>
      {[...missing, ...list.filter(has)].map((s) => {
        const skill = has(s),
          core = target.required.includes(s);
        return (
          <div key={s} className="gapline">
            {skill ? <Check /> : <Plus />}
            <div>
              <b>{s}</b>
              <sub>
                {core ? "Required" : "Preferred"} ·{" "}
                {skill
                  ? "Self-rated / " + skill.level
                  : core
                    ? "Priority 1"
                    : "Priority 2"}
              </sub>
              {job?.evidence[s] ? (
                <blockquote>Résumé mention · {job.evidence[s]}</blockquote>
              ) : (
                skill?.source && (
                  <Link to="/app/resume">Imported from résumé review</Link>
                )
              )}
              {job?.neighbors[s] && (
                <sub>
                  Nearest at save · {job.neighbors[s][0]} (
                  {fmt(job.neighbors[s][1])})
                </sub>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
function Gaps({ roles, jobs }: { roles: Role[]; jobs: Job[] }) {
  const [choice, set] = useState(
    new URLSearchParams(location.search).get("role") || "",
  );
  const all = [...jobs, ...roles];
  const id = (r: Role | Job) => ("id" in r ? r.id : r.title);
  const target = all.find((r) => id(r) === choice) || all[0];
  return (
    <div className="splitview">
      <section className="panel">
        <label>
          Compare with
          <select
            aria-label="Compare with"
            value={id(target)}
            onChange={(e) => set(e.target.value)}
          >
            {all.map((r) => (
              <option key={id(r)} value={id(r)}>
                {"id" in r ? "Saved · " : ""}
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <GapRows target={target} />
      </section>
      <section className="panel">
        <small>ROLE COMPARISON</small>
        <h3>Weighted coverage</h3>
        <p>Required skills count twice. Select a role to inspect gaps.</p>
        {roles.map((r) => (
          <button
            key={r.title}
            aria-pressed={r === target}
            className="compare"
            onClick={() => set(r.title)}
          >
            {r.title} · {Math.round(r.coverage * 100)}%
            <Meter value={r.coverage} />
          </button>
        ))}
      </section>
    </div>
  );
}
const examples = [
  [
    "Frontend developer",
    "Required: JS, HTML, React and CSS.\nPreferred: TypeScript and Git.",
  ],
  [
    "Analytics associate",
    "Required: Excel, SQL, Python.\nNice to have: Power BI and Tableau.",
  ],
];
function Jobs({
  jobs,
  reload,
}: {
  jobs: Job[];
  reload: () => Promise<unknown>;
}) {
  const { action, query } = useLibrary();
  const [title, setTitle] = useState(""),
    [description, setText] = useState(""),
    [resume, select] = useState(""),
    [active, open] = useState("");
  const current = jobs.find((j) => j.id === active) || jobs[0];
  const run = useMutation<Job | void, Error, string>({
    mutationFn: (id: string) =>
      id
        ? action<void>("/jobs/" + id, "DELETE")
        : action<Job>("/jobs", "POST", {
            title,
            description,
            resume: resume || null,
          }),
    onSuccess: async (j) => {
      open(j?.id || "");
      await reload();
    },
  });
  return (
    <div className="splitview">
      <div>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run.mutate("");
          }}
        >
          <small>FICTIONAL SAMPLES</small>
          <div className="actions">
            {examples.map(([t, d]) => (
              <button
                type="button"
                key={t}
                onClick={() => {
                  setTitle(t);
                  setText(d);
                }}
              >
                {t} ↗
              </button>
            ))}
          </div>
          <label>
            Job title
            <input
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              required
              minLength={10}
              maxLength={6000}
              rows={6}
              placeholder="Paste the job description, including required and preferred skills…"
              value={description}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <label>
            Evidence
            <select
              aria-label="Evidence"
              value={resume}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Confirmed skills only</option>
              {query.data?.map((r, i) => (
                <option key={r.id} value={r.id}>
                  {r.format.toUpperCase()} ·{" "}
                  {new Date(r.created).toLocaleDateString()} · {i + 1}
                </option>
              ))}
            </select>
          </label>
          <sub>
            Saves the description, scores and matched excerpts locally until you
            delete this analysis, even if you remove the résumé. Limit 20.
          </sub>
          <Button
            type="submit"
            disabled={run.isPending}
            variant="contained"
            endIcon={<ArrowRight />}
          >
            {run.isPending ? "Working…" : "Analyze & save"}
          </Button>
          {run.error && <p role="alert">{failure(run.error)}</p>}
        </form>
        <h3>Saved analyses · {jobs.length}</h3>
        {jobs.map((j) => (
          <button className="compare" key={j.id} onClick={() => open(j.id)}>
            {j.title} · {new Date(j.created).toLocaleString()}
          </button>
        ))}
      </div>
      <section aria-live="polite">
        {current ? (
          <>
            <div className="folio">
              <small>SAVED SNAPSHOT</small>
              <h2>{current.title}</h2>
              <p>Exact matches · {current.matched.join(", ") || "None"}</p>
              <h3>
                Cosine similarity ·{" "}
                {current.similarity === null
                  ? "Unavailable"
                  : fmt(current.similarity)}
              </h3>
              <p>
                MiniLM compares the job to skills and optional résumé text
                (first 560 words per side). Nearest skills are suggestions only.
                Similarity does not predict hiring.
              </p>
            </div>
            <div className="panel">
              <details>
                <summary>Original description</summary>
                {current.description}
              </details>
              <GapRows target={current} />
              <Button
                disabled={run.isPending}
                onClick={() => {
                  if (confirm("Delete this saved analysis?"))
                    run.mutate(current.id);
                }}
              >
                Delete analysis
              </Button>
            </div>
          </>
        ) : (
          <div className="folio">
            <Compass />
            <h2>Read between the lines.</h2>
            <p>
              Compare exact tools and related concepts. Use Required and
              Preferred headings. Unmarked terms default to required. Review the
              results for context and negation.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
export default function Career({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const roles = useData<Result>(
    "/career",
    ["gaps", "recommendations"].includes(slug),
  );
  const jobs = useData<Job[]>("/jobs", ["gaps", "jobs"].includes(slug));
  const model = useData<Model>("/career/model", slug === "transparency");
  const failed = [roles, jobs, model].find((q) => q.isError);
  return (
    <div className="career">
      <small>INTELLIGENCE / {slug.toUpperCase()}</small>
      <h1>{title}</h1>
      {failed ? (
        <p role="alert">
          {message(failed.error)}{" "}
          <button onClick={() => void failed.refetch()}>Retry</button>
        </p>
      ) : slug === "transparency" && model.data ? (
        <Transparency model={model.data} />
      ) : slug === "jobs" && jobs.data ? (
        <Jobs jobs={jobs.data} reload={jobs.refetch} />
      ) : slug === "gaps" && roles.data && jobs.data ? (
        <Gaps roles={roles.data.roles} jobs={jobs.data} />
      ) : slug === "recommendations" && roles.data ? (
        <Recommendations data={roles.data} />
      ) : (
        <LinearProgress />
      )}
    </div>
  );
}

import { DocumentPicker, usePersonalDocs } from "./PersonalLibrary";
import { adapt } from "./adaptive";
import { useQuery } from "@tanstack/react-query";
import type { Role } from "./Career";
import { downloadDocx } from "../api/client";
import { LessonGenerator, LessonPreview, LessonEditor } from "./LessonStudio";
import { useEffect, useState, useRef } from "react";
import { Link } from "react-router";
import { useKnowledge } from "./Guide";
import { type Entry, type Store, printNote, date } from "./records";
import { request } from "../api/client";
export const ask = (q: string) =>
  "/app/assistant?ask=" + encodeURIComponent(q.slice(0, 600));
export function Academy({ store, slug }: { store: Store; slug: string }) {
  const { data, error } = useKnowledge();
  const [selected, pick] = useState(
      new URLSearchParams(location.search).get("topic") || "React",
    ),
    [language, lang] = useState("English"),
    [level, setLevel] = useState("Beginner"),
    [search, find] = useState(""),
    [hours, setHours] = useState(store.user.profile.hours || 5);
  const roles = useQuery({
    queryKey: ["adaptive-roles", store.user.email],
    queryFn: () => request<{ roles: Role[] }>("/career"),
    enabled: slug === "roadmap" || slug === "learning",
  });
  const { items, save, remove, notify } = store;
  if (!data)
    return <p>{error ? "Study library unavailable" : "Opening library…"}</p>;
  const docs = data.docs.filter((d) =>
    ["skill", "technology"].includes(d.kind),
  );
  const doc = docs.find((d) => d.title === selected) || docs[0],
    topic = doc.title;
  const history = items.filter(
    (r) => r.kind === "exam" && r.data.finished && r.title === topic,
  );
  const latest = history.find((r) => r.data.mode === "MCQ");
  const weak = latest && latest.data.score < 70;
  const paths = [topic];
  for (let i = 0; i < 4; i++) {
    const parent = data.edges.find(
      (e) => e.a === paths[0] && e.rel === "builds on",
    )?.b;
    if (!parent || paths.includes(parent)) break;
    paths.unshift(parent);
  }
  const role =
    roles.data?.roles.find(
      (r) => r.title.toLowerCase() === store.user.profile.target.toLowerCase(),
    ) || roles.data?.roles[0];
  const inventory = new Set(
    store.user.profile.skills.map((s) => s.name.toLowerCase()),
  );
  const gaps =
    role?.required.filter((s) => !inventory.has(s.toLowerCase())) || [];
  const plan = adapt(
    items,
    topic,
    gaps,
    data.edges,
    hours,
    store.user.profile.format,
  );
  const choose = (
    <div className="fieldgrid">
      <label>
        Study topic
        <select value={topic} onChange={(e) => pick(e.target.value)}>
          {docs.map((d) => (
            <option key={d.id}>{d.title}</option>
          ))}
        </select>
      </label>
      <label>
        Difficulty
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          {["Beginner", "Intermediate", "Advanced", "Adaptive"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    </div>
  );
  const notes = items.filter(
    (r) =>
      ["lesson", "document"].includes(r.kind) &&
      [r.title, r.data.body]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  if (slug === "exams" || slug === "interviews")
    return (
      <>
        {choose}
        <Exam
          key={topic}
          topic={topic}
          store={store}
          level={level}
          interview={slug === "interviews"}
        />
      </>
    );
  return (
    <>
      {choose}
      <div className="section-nav">
        <a href="#study-plan">Study plan</a>
        <a href="#saved-material">Saved material</a>
      </div>
      <div className="trail">
        {paths.map((x) => (
          <button
            key={x}
            disabled={!docs.some((d) => d.title === x)}
            onClick={() => pick(x)}
          >
            {x} →
          </button>
        ))}
      </div>
      <div className="splitview">
        <section className="panel">
          <small>FIELD NOTES / {topic}</small>
          <h2>{topic}</h2>
          <p>{doc.text}</p>
          {doc.url && (
            <a href={doc.url} target="_blank" rel="noreferrer">
              Study reference ↗
            </a>
          )}
          <details>
            <summary>Flashcard · What comes before {topic}?</summary>
            {paths.at(-2) || "Start with the exercise."}
          </details>
          <details>
            <summary>Practice and recall</summary>Demonstrate this technique
            without notes. Record one limitation and a counterexample.{" "}
            {doc.text}
          </details>
          <button
            className="primary"
            onClick={() =>
              void save({
                kind: "lesson",
                title: topic,
                tag: topic,
                body: doc.text,
              })
                .then(() => notify("Lesson saved"))
                .catch(() => {})
            }
          >
            Save study note
          </button>
          <label>
            Explanation language
            <select value={language} onChange={(e) => lang(e.target.value)}>
              <option>English</option>
              <option>Malayalam</option>
            </select>
          </label>
          <div className="picks">
            {[
              "Explain with an example",
              "Explain code line by line",
              "Interview questions and answers",
              "Scenario challenge",
              "Create MCQs with explanations",
              "Revision summary",
              "Architecture flowchart in plain text",
            ].map((x) => (
              <Link
                key={x}
                to={ask(
                  x +
                    " for " +
                    topic +
                    " at " +
                    level +
                    " level in " +
                    language +
                    ". Keep technical terms in English.",
                )}
              >
                {x} ↗
              </Link>
            ))}
          </div>
        </section>
        <section>
          <div className="folio">
            <small>ASSESSMENT EVIDENCE</small>
            <h2>{latest ? latest.data.score + "%" : "No attempt yet"}</h2>
            <p>
              {weak
                ? "Review before advancing."
                : "Latest quiz started on this topic. Completion alone does not prove mastery."}
            </p>
            <Link
              className="primary"
              to={"/app/exams?topic=" + encodeURIComponent(topic)}
            >
              Practice {topic}
            </Link>
          </div>
          <div className="panel">
            <h3 id="study-plan">Adaptive study plan</h3>
            <p>
              The preview updates from recent question scores, prerequisites and
              unconfirmed role requirements.
            </p>
            <Link
              to={ask(
                "Explain a weekly study order for " +
                  topic +
                  " and its public prerequisites",
              )}
            >
              Ask AI to explain the study order ↗
            </Link>
            <label>
              Hours per week
              <input
                type="number"
                min="1"
                max="40"
                value={hours}
                onChange={(e) =>
                  setHours(Math.min(40, Math.max(1, +e.target.value)))
                }
              />
            </label>
            <sub>
              30 minutes per step · {plan.at(-1)?.week || 0} weeks ·{" "}
              {role?.title || "Selected topic"}
            </sub>
            {plan.map((p, i) => (
              <p key={i}>
                Week {p.week} · Day {p.day} — {p.task}
              </p>
            ))}
            <button
              onClick={() =>
                void save({
                  kind: "roadmap",
                  title: topic,
                  body: plan
                    .map(
                      (p) =>
                        "Week " + p.week + " · Day " + p.day + " — " + p.task,
                    )
                    .join("\n"),
                  stage: "0",
                  tag: String(hours),
                }).catch(() => {})
              }
            >
              Approve and save plan →
            </button>
          </div>
        </section>
      </div>
      {items
        .filter((r) => r.kind === "roadmap")
        .map((r) => (
          <article className="panel" key={r.id}>
            <h3>
              {r.title} · {r.data.tag} h/week
            </h3>
            {r.data.body.split("\n").map((step, i) => (
              <p key={i}>
                <button
                  disabled={i !== +r.data.stage}
                  onClick={() =>
                    void save(
                      {
                        ...r.data,
                        title: r.title,
                        kind: r.kind,
                        stage: String(i + 1),
                      },
                      r,
                    ).catch(() => {})
                  }
                >
                  {i < +r.data.stage ? "✓" : "○"} {step}
                </button>
              </p>
            ))}
            <button onClick={() => remove(r)}>Delete plan</button>
          </article>
        ))}
      {slug === "learning" && (
        <LessonGenerator
          key={topic}
          store={store}
          topic={topic}
          level={level}
          language={language}
        />
      )}
      <h2 id="saved-material">Personal library</h2>
      <input
        aria-label="Search saved material"
        placeholder="Search notes and documents"
        value={search}
        onChange={(e) => find(e.target.value)}
      />
      {!notes.length && <p>No matching saved material.</p>}
      {notes.map((r) => (
        <details key={r.id}>
          <summary>
            {r.title} · {date(r.created)}
          </summary>
          <div className="papertext">{r.data.body}</div>
          {r.data.artifact && <LessonPreview artifact={r.data.artifact} />}
          {r.kind === "lesson" && (
            <>
              <details>
                <summary>Edit lesson</summary>
                <LessonEditor key={r.rev} entry={r} store={store} />
              </details>
              {docs.some((d) => d.title === r.data.tag) && (
                <Link
                  to={
                    "/app/exams?topic=" +
                    encodeURIComponent(r.data.tag) +
                    "&lesson=" +
                    encodeURIComponent(r.id)
                  }
                >
                  Configure exam for this lesson ↗
                </Link>
              )}
            </>
          )}
          <button onClick={() => printNote(r.title, r.data.body)}>
            Print / PDF
          </button>{" "}
          {r.kind === "lesson" && (
            <button
              onClick={() =>
                void downloadDocx(r.id, r.title).catch(() =>
                  notify("DOCX export failed."),
                )
              }
            >
              Download DOCX
            </button>
          )}
          <button onClick={() => remove(r)}>Delete</button>
        </details>
      ))}
    </>
  );
}
function Exam({
  store,
  topic,
  interview,
  level,
}: {
  store: Store;
  topic: string;
  interview: boolean;
  level: string;
}) {
  const { items, update, user, remove } = store;
  const docs = usePersonalDocs(user.email);
  const preset = new URLSearchParams(location.search).get("doc");
  const [sourceIds, setSourceIds] = useState<string[]>(preset ? [preset] : []);
  const [aiConsent, enableAI] = useState(false);
  const [examError, reportError] = useState("");
  const lessonId = new URLSearchParams(location.search).get("lesson");
  const savedLesson = items.find(
    (r) => r.kind === "lesson" && r.id === lessonId && r.data.tag === topic,
  );
  const [mode, change] = useState(interview ? "Interview" : "MCQ"),
    [scope, range] = useState("Topic"),
    [count, size] = useState(3),
    [minutes, time] = useState(10),
    [active, select] = useState("");
  const attempts = items.filter(
    (r) =>
      r.kind === "exam" &&
      ["Interview", "Behavioral"].includes(r.data.mode) === interview,
  );
  const current = attempts.find((r) => !r.data.finished && r.id === active);
  if (current)
    return <Attempt entry={current} store={store} close={() => select("")} />;
  return (
    <>
      <div className="splitview">
        <section className="panel">
          <small>{interview ? "MOCK SESSION" : "EXAM CONFIGURATION"}</small>
          {savedLesson && (
            <p>
              Lesson topic · {savedLesson.title}. Only the public topic and
              references are sent.
            </p>
          )}
          <h3>{interview ? user.profile.target || "Role practice" : topic}</h3>
          <label>
            Question format
            <select value={mode} onChange={(e) => change(e.target.value)}>
              {(interview
                ? ["Interview", "Behavioral"]
                : ["MCQ", "Descriptive", "Scenario", "Coding"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Coverage
            <select value={scope} onChange={(e) => range(e.target.value)}>
              <option>Topic</option>
              <option>Module</option>
              <option>Syllabus</option>
            </select>
          </label>
          <div className="fieldgrid">
            <label>
              Questions
              <input
                type="number"
                min="1"
                max="10"
                value={count}
                onChange={(e) => size(+e.target.value)}
              />
            </label>
            <label>
              Minutes
              <input
                type="number"
                min="1"
                max="120"
                value={minutes}
                onChange={(e) => time(+e.target.value)}
              />
            </label>
          </div>
          {!interview && (
            <DocumentPicker
              docs={docs.data || []}
              ids={sourceIds}
              change={setSourceIds}
            />
          )}
          {!interview && (
            <label>
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => enableAI(e.target.checked)}
              />{" "}
              Generate with AI using public references and selected personal
              excerpts
            </label>
          )}
          <button
            className="primary"
            disabled={
              update.isPending ||
              count < 1 ||
              count > 10 ||
              minutes < 1 ||
              minutes > 120
            }
            onClick={() =>
              void update
                .mutateAsync({
                  method: "POST",
                  path: "/exams",
                  value: {
                    role: user.profile.target,
                    ai_consent: aiConsent,
                    document_ids: aiConsent ? sourceIds : [],
                    lesson_id: savedLesson?.id,
                    topic,
                    mode,
                    scope,
                    count,
                    minutes,
                    difficulty: level,
                  },
                })
                .then((r) => {
                  select(r.id);
                  reportError("");
                })
                .catch(() =>
                  reportError(
                    "Exam could not be prepared. Retry or deselect AI for local questions.",
                  ),
                )
            }
          >
            {update.isPending ? "Preparing questions…" : "Start session"}
          </button>
        </section>
        <aside className="folio">
          {examError && <p role="alert">{examError}</p>}
          <small>HOW SCORING WORKS</small>
          <h2>{attempts.filter((r) => r.data.finished).length} completed</h2>
          <p>
            MCQs use the study guide answer key. Written practice earns 25
            points each for detail, topic vocabulary, example and reasoning
            markers. Generated written questions use a rubric specific to each
            question. Both written scores use keyword heuristics and are
            advisory. Code is never executed.
          </p>
          <p>
            Adaptive sets the level from your latest score for this topic and
            format. Below 50 starts at beginner, 80 advances to advanced.
          </p>
        </aside>
      </div>
      <h2 id="attempt-history">Attempt history</h2>
      {!attempts.length && (
        <p>Completed results and resumable attempts will appear here.</p>
      )}
      {attempts.filter((r) => r.data.finished).slice(0, 5).length > 0 && (
        <div className="panel">
          <h3>Recommended revision</h3>
          {[
            ...new Set(
              attempts
                .filter((r) => r.data.finished)
                .slice(0, 5)
                .flatMap((r) =>
                  r.data.questions
                    .filter((q) => (q.score ?? 100) < 70)
                    .map((q) => q.topic),
                ),
            ),
          ].map((t) => (
            <p key={t}>
              <Link to={"/app/learning?topic=" + encodeURIComponent(t)}>
                Review {t} ↗
              </Link>
            </p>
          ))}
        </div>
      )}
      {attempts.map((r) => (
        <Result
          key={r.id}
          r={r}
          resume={() => select(r.id)}
          retake={() => {
            change(r.data.mode);
            range(r.data.scope || "Topic");
            size(r.data.questions.length);
            time(r.data.minutes || 10);
            enableAI(!!r.data.ai_consent);
            window.scrollTo(0, 0);
          }}
          remove={() => remove(r)}
        />
      ))}
    </>
  );
}
function Result({
  r,
  resume,
  retake,
  remove,
}: {
  r: Entry;
  resume: () => void;
  retake: () => void;
  remove: () => void;
}) {
  const d = r.data;
  const report = d.questions
    .map((q, i) =>
      [
        q.topic + " · " + q.prompt,
        d.responses[i],
        q.score + " / 100",
        q.explanation,
      ].join("\n"),
    )
    .join("\n\n");
  return (
    <article className="panel">
      <small>
        {date(r.created)} · {d.mode} · {d.level}
      </small>
      <h3>
        {r.title} · {d.finished ? d.score + "%" : "Active"}
      </h3>
      {d.finished && <button onClick={retake}>Reuse exam settings</button>}
      {d.finished ? (
        <>
          {d.questions.map((q, i) => (
            <details key={i}>
              <summary>
                {q.topic} · {q.score}% · {q.prompt}
              </summary>
              <p>{d.responses[i] || "No response"}</p>
              {q.options.length > 0 && <b>Key · {q.correct}</b>}
              <p>{q.explanation}</p>
              {q.sources?.length ? (
                <p>References · {q.sources.join(" · ")}</p>
              ) : null}
              {Object.entries(q.rubric || {}).map(([k, v]) => (
                <sub key={k}>
                  {v ? "Observed" : "Develop"} · {k}
                </sub>
              ))}
              <Link
                to={ask(
                  "Explain a stronger response for this exercise without personal claims. " +
                    q.prompt,
                )}
              >
                Request a worked example ↗
              </Link>
            </details>
          ))}
          <p>
            {d.score < 70
              ? "Revisit missed topics tomorrow, practice with an example and retake."
              : "Try an independent project and review again in one week."}
          </p>
          <div className="actions">
            <button onClick={() => printNote(r.title, report)}>
              Export report PDF
            </button>
            <Link to={"/app/learning?topic=" + encodeURIComponent(r.title)}>
              Revision plan ↗
            </Link>
          </div>
        </>
      ) : (
        <button onClick={resume}>Resume session</button>
      )}{" "}
      <button onClick={remove}>Delete attempt</button>
    </article>
  );
}
function Attempt({
  entry,
  store,
  close,
}: {
  entry: Entry;
  store: Store;
  close: () => void;
}) {
  const d = entry.data;
  const [index, go] = useState(0),
    [answers, set] = useState(d.responses),
    [flags, mark] = useState(d.flags),
    [remaining, tick] = useState(() =>
      Math.max(0, d.deadline - Math.floor(Date.now() / 1000)),
    ),
    [state, status] = useState("Saved");
  const chain = useRef(Promise.resolve()),
    dirty = useRef(false);
  const q = d.questions[index];
  const { user, query } = store;
  const refresh = query.refetch;
  useEffect(() => {
    const timer = setInterval(
      () => tick(Math.max(0, d.deadline - Math.floor(Date.now() / 1000))),
      1000,
    );
    return () => clearInterval(timer);
  }, [d.deadline]);
  useEffect(() => {
    if (!dirty.current && remaining > 0) return;
    const t = setTimeout(() => {
      dirty.current = false;
      chain.current = chain.current.then(async () => {
        try {
          const result = await request<Entry>(
            "/studio/" + entry.id + "/answers",
            "POST",
            { responses: answers, flags, submit: false },
            user.csrf,
          );
          status("Saved");
          if (result.data.finished) await refresh();
        } catch {
          status("Save failed · retry");
        }
      });
    }, 200);
    return () => clearTimeout(t);
  }, [answers, flags, remaining, entry.id, user.csrf, refresh]);
  return (
    <section className="panel exam-sheet">
      <div className="row">
        <small>
          {d.level} · {state}
        </small>
        <strong>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
        </strong>
      </div>
      <p className="exam-legend">
        {answers.filter(Boolean).length} of {answers.length} answered ·{" "}
        {flags.filter(Boolean).length} marked for review
      </p>
      <div className="picks">
        {d.questions.map((_, i) => (
          <button
            key={i}
            aria-label={
              "Question " +
              (i + 1) +
              (answers[i] ? " answered" : " unanswered") +
              (flags[i] ? ", flagged" : "")
            }
            aria-pressed={i === index}
            onClick={() => go(i)}
          >
            {i + 1}
            {flags[i] ? " ⚑" : answers[i] ? " ✓" : ""}
          </button>
        ))}
      </div>
      <h2>{q.topic}</h2>
      <h3>{q.prompt}</h3>
      {index > 0 && d.mode === "Interview" && (
        <p>
          {answers[index - 1].length < 80
            ? "Add a concrete example to your previous response."
            : "Which alternative did you reject and why?"}
        </p>
      )}
      {q.options.length ? (
        q.options.map((o) => (
          <button
            className="choice"
            key={o}
            aria-pressed={answers[index] === o}
            disabled={!remaining}
            onClick={() => {
              dirty.current = true;
              status("Saving");
              set(answers.map((a, i) => (i === index ? o : a)));
            }}
          >
            {o}
          </button>
        ))
      ) : (
        <textarea
          aria-label="Your response"
          rows={9}
          maxLength={12000}
          disabled={!remaining}
          value={answers[index]}
          onChange={(e) => {
            dirty.current = true;
            status("Saving");
            set(answers.map((a, i) => (i === index ? e.target.value : a)));
          }}
        />
      )}
      <div className="actions">
        <button
          onClick={() => {
            dirty.current = true;
            mark(flags.map((v, i) => (i === index ? !v : v)));
          }}
        >
          Mark for review
        </button>
        <button
          disabled={index === answers.length - 1}
          onClick={() => go(index + 1)}
        >
          Next question
        </button>
        <button
          className="primary"
          onClick={async () => {
            if (!confirm("Submit and lock answers?")) return;
            dirty.current = false;
            await chain.current;
            await store.update
              .mutateAsync({
                path: "/" + entry.id + "/answers",
                method: "POST",
                value: { responses: answers, flags, submit: true },
              })
              .then(close)
              .catch(() => {});
          }}
        >
          Submit answers
        </button>
      </div>
    </section>
  );
}

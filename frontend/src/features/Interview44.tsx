import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { request } from "../api/client";
import { useKnowledge } from "./Guide";
import { DocumentPicker, usePersonalDocs } from "./PersonalLibrary";
import type { Store, Entry } from "./records";

type Turn = {
  question: string;
  answer: string;
  feedback: string;
  missing: string[];
  improved: string;
  citations: string[];
  rubric: Record<string, boolean>;
  feedback_type?: string;
  review_status?: string;
};
type State = {
  role: string;
  topic: string;
  format: string;
  level: string;
  experience: string;
  minutes: number;
  documents: string[];
  question: string;
  turns: Turn[];
  deadline: number;
  finished: boolean;
};
type Session = Omit<Entry, "data"> & { data: State };
type Recognition = {
  lang: string;
  continuous: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
const formats = [
  "Technical",
  "HR",
  "Behavioral",
  "Scenario",
  "Project",
  "AI/ML",
  "Frontend",
  "Full-stack",
  "Role-specific",
  "Résumé",
];

function Voice({
  question,
  append,
}: {
  question: string;
  append: (text: string) => void;
}) {
  const web = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const recognizer = web.SpeechRecognition || web.webkitSpeechRecognition;
  const active = useRef<Recognition>(null);
  const [mic, setMic] = useState(false),
    [status, report] = useState("");
  useEffect(
    () => () => {
      active.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );
  function start() {
    if (!recognizer) return;
    if (
      !confirm(
        "Use microphone for browser transcription? Your browser may send audio to its speech service.",
      )
    )
      return;
    const recognition = new recognizer();
    active.current = recognition;
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.onresult = (e) =>
      append(
        Array.from(e.results)
          .map((r) => r[0].transcript)
          .join(" "),
      );
    recognition.onerror = () => {
      setMic(false);
      report("Browser transcription failed. You can type your answer.");
    };
    recognition.onend = () => setMic(false);
    try {
      recognition.start();
      setMic(true);
      report("Listening…");
    } catch {
      setMic(false);
      report("Microphone unavailable.");
    }
  }
  return (
    <details>
      <summary>Optional voice practice</summary>
      <p>
        Start only if you are comfortable with your browser's speech service
        processing audio. The transcript is editable before submitting.
      </p>
      {recognizer ? (
        <button
          onClick={
            mic
              ? () => {
                  active.current?.stop();
                  setMic(false);
                  report("Stopped.");
                }
              : start
          }
        >
          {mic ? "Stop microphone" : "Start microphone"}
        </button>
      ) : (
        <p>Speech recognition is unavailable here. Type your answer below.</p>
      )}
      {typeof SpeechSynthesisUtterance !== "undefined" && (
        <div className="actions">
          <button
            onClick={() => {
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(
                new SpeechSynthesisUtterance(question),
              );
            }}
          >
            Read question
          </button>
          <button onClick={() => window.speechSynthesis.cancel()}>
            Stop reading
          </button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
export default function Interview44({ store }: { store: Store }) {
  const { data: knowledge } = useKnowledge();
  const docs = usePersonalDocs(store.user.email);
  const [id, select] = useState(""),
    [role, setRole] = useState(
      store.user.profile.target || "Software engineer",
    ),
    [topic, setTopic] = useState("React");
  const [format, setFormat] = useState("Technical"),
    [level, setLevel] = useState("Beginner"),
    [experience, setExperience] = useState("Entry"),
    [minutes, duration] = useState(10);
  const urlDoc = new URLSearchParams(location.search).get("doc");
  const [documents, setDocuments] = useState<string[]>(urlDoc ? [urlDoc] : []);
  const [response, write] = useState(""),
    [ai, setAI] = useState(false),
    [busy, work] = useState(false),
    [error, report] = useState("");
  const [now, tick] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => tick(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const sessions = store.items.filter(
    (r) => r.kind === "interview44",
  ) as unknown as Session[];
  const current = sessions.find((r) => r.id === id);
  const d = current?.data;
  async function start(
    config = { role, topic, format, level, experience, minutes, documents },
  ) {
    work(true);
    report("");
    try {
      const result = await request<Session>(
        "/interviews",
        "POST",
        config,
        store.user.csrf,
      );
      select(result.id);
      write("");
      await store.query.refetch();
    } catch {
      report(
        "Could not start this practice session. Check selected evidence and session settings.",
      );
    } finally {
      work(false);
    }
  }
  async function send(finish = false) {
    if (!current) return;
    work(true);
    report("");
    try {
      await request(
        "/interviews/" + current.id + "/answer",
        "POST",
        {
          text: response,
          revision: current.rev,
          ai: ai && !finish,
          consent: ai && !finish,
          finish,
        },
        store.user.csrf,
      );
      write("");
      await store.query.refetch();
    } catch {
      report("Could not save this response. Your answer is still available.");
    } finally {
      work(false);
      setAI(false);
    }
  }
  const remaining = d ? Math.max(0, d.deadline - now) : 0;
  const topics =
    knowledge?.docs.filter((x) => ["skill", "technology"].includes(x.kind)) ||
    [];
  return (
    <>
      <p>
        Practice feedback is advisory. Scores and language patterns do not
        measure hiring potential.
      </p>
      <div className="splitview">
        <section className="panel">
          {!d || d.finished ? (
            <>
              <h2>Configure interview</h2>
              <label>
                Target role
                <input
                  value={role}
                  maxLength={120}
                  onChange={(e) => setRole(e.target.value)}
                />
              </label>
              <label>
                Interview topic
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  {topics.map((t) => (
                    <option key={t.id}>{t.title}</option>
                  ))}
                </select>
              </label>
              <div className="fieldgrid">
                {(
                  [
                    ["Format", format, setFormat, formats],
                    [
                      "Difficulty",
                      level,
                      setLevel,
                      ["Beginner", "Intermediate", "Advanced"],
                    ],
                    [
                      "Experience",
                      experience,
                      setExperience,
                      ["Entry", "Mid-level", "Senior"],
                    ],
                  ] as const
                ).map(([label, value, set, options]) => (
                  <label key={label}>
                    {label}
                    <select value={value} onChange={(e) => set(e.target.value)}>
                      {options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <label>
                  Minutes
                  <input
                    type="number"
                    min={2}
                    max={60}
                    value={minutes}
                    onChange={(e) => duration(+e.target.value)}
                  />
                </label>
              </div>
              <DocumentPicker
                docs={docs.data || []}
                ids={documents}
                change={setDocuments}
              />
              <button
                className="primary"
                disabled={busy || !role.trim() || minutes < 2 || minutes > 60}
                onClick={() => void start()}
              >
                Start practice
              </button>
            </>
          ) : (
            <>
              <div className="row">
                <h2>Question {d.turns.length + 1}</h2>
                <strong>
                  {Math.floor(remaining / 60)}:
                  {String(remaining % 60).padStart(2, "0")}
                </strong>
              </div>
              <p>{d.question}</p>
              <Voice
                question={d.question}
                append={(v) =>
                  write((previous) =>
                    (previous + " " + v).trim().slice(0, 1800),
                  )
                }
              />
              <label>
                Your response
                <textarea
                  rows={7}
                  maxLength={1800}
                  value={response}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={ai}
                  onChange={(e) => setAI(e.target.checked)}
                />{" "}
                Send this response, question and selected excerpts to the AI
                service for one advisory review
              </label>
              <button
                className="primary"
                disabled={busy || response.trim().length < 3 || remaining <= 0}
                onClick={() => void send()}
              >
                {busy ? "Reviewing…" : "Submit response"}
              </button>{" "}
              <button disabled={busy} onClick={() => void send(true)}>
                Finish session
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="panel">
          <h2>Interview history</h2>
          {!sessions.length && (
            <p>Practice sessions appear here after you start.</p>
          )}
          {sessions.map((s) => (
            <button
              className="compare"
              key={s.id}
              aria-pressed={s.id === id}
              onClick={() => {
                select(s.id);
                write("");
                setAI(false);
              }}
            >
              {s.title} · {s.data.format} · {s.data.turns.length} responses
            </button>
          ))}
          {d?.finished && (
            <button
              disabled={busy}
              onClick={() =>
                void start({
                  role: d.role,
                  topic: d.topic,
                  format: d.format,
                  level: d.level,
                  experience: d.experience,
                  minutes: d.minutes,
                  documents: d.documents,
                })
              }
            >
              Retake selected interview
            </button>
          )}
          {current && (
            <button
              onClick={() => {
                if (confirm("Delete this interview and its saved responses?"))
                  void request(
                    "/studio/" + current.id,
                    "DELETE",
                    undefined,
                    store.user.csrf,
                  )
                    .then(() => {
                      select("");
                      return store.query.refetch();
                    })
                    .catch(() =>
                      report("Could not delete this practice session."),
                    );
              }}
            >
              Delete interview
            </button>
          )}
          {d && (
            <p>
              <Link to={"/app/learning?topic=" + encodeURIComponent(d.topic)}>
                Revise {d.topic} ↗
              </Link>
              {" · "}
              <Link to={"/app/exams?topic=" + encodeURIComponent(d.topic)}>
                Practice assessment ↗
              </Link>
            </p>
          )}
        </section>
      </div>
      {d && (
        <section className="panel">
          <h2>Practice feedback · {d.topic}</h2>
          {d.turns.length === 0 && <p>Submit an answer to see feedback.</p>}
          {d.turns.map((t, i) => (
            <details key={i}>
              <summary>
                {t.feedback_type || "Local rubric"} · Question {i + 1}
                {t.review_status && " · " + t.review_status}
              </summary>
              <h3>{t.question}</h3>
              <p>{t.answer}</p>
              <p>{t.feedback}</p>
              <ul>
                {Object.entries(t.rubric).map(([key, yes]) => (
                  <li key={key}>
                    {key} · {yes ? "Observed" : "Develop"}
                  </li>
                ))}
              </ul>
              {t.missing.length > 0 && <p>Review · {t.missing.join(", ")}</p>}
              <p>Suggested response or reference · {t.improved}</p>
              {t.citations.length > 0 && (
                <p>Sources · {t.citations.join(", ")}</p>
              )}
            </details>
          ))}
        </section>
      )}
    </>
  );
}

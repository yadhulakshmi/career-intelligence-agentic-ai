import { DocumentPicker, usePersonalDocs } from "./PersonalLibrary";
import { useState } from "react";
import { request } from "../api/client";
import type { Store, Entry } from "./records";

export type Artifact = {
  sections: { heading: string; text: string }[];
  cards: { prompt: string; options: string[]; answer: string }[];
  nodes: { id: string; label: string }[];
  edges: { source: string; target: string; label: string }[];
  sources: string[];
};

const formats = [
  "Study notes",
  "Explanation",
  "Practical examples",
  "Code walkthrough",
  "Interview Q&A",
  "Scenarios",
  "Flashcards",
  "MCQs",
  "Revision summary",
  "Exercises",
  "Concept map",
  "Flowchart",
  "Architecture",
];

export function LessonGenerator({
  store,
  topic,
  level,
  language,
}: {
  store: Store;
  topic: string;
  level: string;
  language: string;
}) {
  const docs = usePersonalDocs(store.user.email);
  const preset = new URLSearchParams(location.search).get("doc");
  const [ids, setIds] = useState<string[]>(preset ? [preset] : []);
  const [format, choose] = useState(formats[0]);
  const [consent, allow] = useState(false);
  const [running, wait] = useState(false);
  const [status, report] = useState("");
  async function generate() {
    wait(true);
    report("");
    try {
      const lesson = await request<Entry>(
        "/studio/lessons/generate",
        "POST",
        {
          topic,
          level: level === "Adaptive" ? "Intermediate" : level,
          language,
          format,
          consent: true,
          document_ids: ids,
        },
        store.user.csrf,
      );
      await store.query.refetch();
      report(
        lesson.title.endsWith(" · Local graph")
          ? "AI explanation failed validation. Saved a local graph and study note."
          : "Saved to your personal library.",
      );
    } catch {
      report(
        "Generation could not be verified. Try again or use the local study notes.",
      );
    } finally {
      wait(false);
      allow(false);
    }
  }
  return (
    <div className="panel">
      <h3>Generate a learning resource</h3>
      <DocumentPicker docs={docs.data || []} ids={ids} change={setIds} />
      <label>
        Resource format
        <select value={format} onChange={(e) => choose(e.target.value)}>
          {formats.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => allow(e.target.checked)}
        />{" "}
        Send the public topic, study references and selected personal excerpts
        to the AI service
      </label>
      <button
        type="button"
        className="primary"
        disabled={!consent || running}
        onClick={() => void generate()}
      >
        {running ? "Generating…" : "Generate and save"}
      </button>
      <p role="status">{status}</p>
    </div>
  );
}

export function LessonPreview({ artifact }: { artifact: Artifact }) {
  const labels = new Map(artifact.nodes.map((n) => [n.id, n.label]));
  return (
    <>
      {artifact.nodes.length > 0 && (
        <figure className="lesson-diagram">
          <figcaption>Diagram relationships</figcaption>
          {artifact.edges.map((edge, i) => (
            <div className="lesson-edge" key={i}>
              <strong>{labels.get(edge.source)}</strong>
              <span>{edge.label} →</span>
              <strong>{labels.get(edge.target)}</strong>
            </div>
          ))}
        </figure>
      )}
      {artifact.cards.map((card, i) => (
        <details key={i}>
          <summary>{card.prompt}</summary>
          {card.options.length > 0 && (
            <ul>
              {card.options.map((option, j) => (
                <li key={j}>{option}</li>
              ))}
            </ul>
          )}
          <details>
            <summary>Reveal answer</summary>
            <p>{card.answer}</p>
          </details>
        </details>
      ))}
      {artifact.sources.length > 0 && (
        <p>References · {artifact.sources.join(" · ")}</p>
      )}
    </>
  );
}

export function LessonEditor({ entry, store }: { entry: Entry; store: Store }) {
  const [title, name] = useState(entry.title);
  const [body, write] = useState(entry.data.body);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void store
          .save({ ...entry.data, kind: "lesson", title, body }, entry)
          .then(() => store.notify("Lesson updated"))
          .catch(() => {});
      }}
    >
      <label>
        Lesson title
        <input
          required
          maxLength={120}
          value={title}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      <label>
        Study notes
        <textarea
          rows={8}
          maxLength={12000}
          value={body}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button className="primary" disabled={store.update.isPending}>
        Save edits
      </button>
    </form>
  );
}

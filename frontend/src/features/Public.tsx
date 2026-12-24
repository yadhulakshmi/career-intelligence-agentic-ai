import { Chapters } from "./Story";
import { useState } from "react";
import { Brand } from "../Brand";
import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { request } from "../api/client";
const Graph = lazy(() => import("./Guide").then((m) => ({ default: m.Graph })));
const Openings = lazy(() =>
  import("./Finish").then((m) => ({ default: m.Openings })),
);
export const sections = [
  [
    "openings",
    "Remote jobs",
    "Browse public listings",
    "No account required. Search the latest available remote listings.",
    "",
  ],
  [
    "features",
    "Features",
    "Build an evidence trail",
    "Review résumé highlights, rate skills yourself and compare roles. Open a job to distinguish required tools from optional ones.",
    "Use the research desk to inspect study notes and their sources.",
  ],
  [
    "how-it-works",
    "How it works",
    "From document to decision",
    "01 · Upload a fictional PDF, image or Word document. Check the original line before importing a skill.",
    "02 · Pick a role, paste a description and compare gaps. 03 · Explore prerequisites in the graph and test your understanding with a project.",
  ],
  [
    "technology",
    "AI technology",
    "Inside a recommendation",
    "A neural network scores five occupational families from technology lists. Editorial role requirements refine suggestions. Personal hiring outcomes are outside the model’s scope.",
    "Local search combines MiniLM and BM25. The assistant shows excerpts by default. Generation requires a configured provider and explicit opt-in.",
  ],
  [
    "explore",
    "Career Explorer",
    "Trace a career path",
    "Choose a role, follow its tools and inspect prerequisites. Each connection is an editorial relationship.",
    "",
  ],
  [
    "resources",
    "Resources",
    "A working library",
    "Browse selected learning references alongside original practice exercises. External sites have their own privacy policies.",
    "",
  ],
  [
    "about",
    "About",
    "Make career decisions inspectable",
    "Career Growth Tracker AI is a local research prototype for people exploring career changes. Every skill review starts with human confirmation.",
    "Occupational families are adapted from the US O*NET 29.3 Database, National Center for O*NET Development, under CC BY 4.0. Tool priorities are editorial.",
  ],
  [
    "faq",
    "FAQ",
    "Common questions",
    "Can I use it offline? With the local servers, database and cached models available, profile review and retrieval work without cloud generation.",
    "What does a match mean? A comparison of tools and text. It cannot establish proficiency or predict an offer.",
  ],
  [
    "privacy",
    "Privacy",
    "Control what you share",
    "Account records, extracted lines, job snapshots and conversations stay in local MongoDB. The database administrator can read them. Delete job snapshots and chats separately from résumés.",
    "External generation sends your question and evidence only when selected. Profile tools and derived gaps require a separate choice. Avoid personal details because redaction is incomplete.",
  ],
  [
    "contact",
    "Contact & feedback",
    "Write a feedback note",
    "Describe the screen, what you expected and what happened. Leave out names, credentials and private documents.",
    "Download your note to share manually with the project owner. This form sends nothing.",
  ],
];
export function Directory() {
  return (
    <div className="directory">
      {sections.map(([slug, name]) => (
        <a key={slug} href={"/" + slug}>
          {name} ↗
        </a>
      ))}
    </div>
  );
}
function Resources() {
  const [term, filter] = useState("");
  const { data, error } = useQuery({
    queryKey: ["knowledge"],
    queryFn: () =>
      request<{
        docs: {
          title: string;
          text: string;
          kind: string;
          id: string;
          url: string;
        }[];
      }>("/knowledge"),
  });
  return error ? (
    <p>Library unavailable.</p>
  ) : (
    <>
      <input
        placeholder="Find a resource"
        aria-label="Find a resource"
        value={term}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="reading-list">
        {data?.docs
          .filter(
            (x) =>
              x.kind === "resource" &&
              (x.title + " " + x.text)
                .toLowerCase()
                .includes(term.toLowerCase()),
          )
          .map((d) => (
            <article key={d.id}>
              <a href={d.url}>{d.title} ↗</a>
              <p>{d.text}</p>
            </article>
          ))}
      </div>
    </>
  );
}
export default function Public() {
  const [note, set] = useState("");
  const [slug, name, title, body, more] = sections.find(
    ([path]) => location.pathname.replace(/\/$/, "") === "/" + path,
  )!;
  return (
    <div className={"ascent public-page page-" + slug}>
      <header>
        <div className="bound">
          <Brand />
          <nav className="site-links">
            <a href="/features">Features</a>
            <a href="/technology">Technology</a>
            <a href="/explore">Explorer</a>
          </nav>
          <div className="actions">
            <a href="/login">Log in</a>
            <a className="primary" href="/register">
              Get started
            </a>
          </div>
        </div>
      </header>
      <main className="bound">
        <section className="journal">
          <small>PRODUCT GUIDE / {name}</small>
          <h1>{title}</h1>
          <p>{body}</p>
          {more && slug !== "faq" && <p>{more}</p>}
        </section>
        <Chapters slug={slug} />
        {slug === "openings" ? (
          <Suspense fallback="Opening listings…">
            <Openings />
          </Suspense>
        ) : slug === "explore" ? (
          <Suspense fallback="Opening map…">
            <Graph />
          </Suspense>
        ) : slug === "resources" ? (
          <Resources />
        ) : slug === "contact" ? (
          <div className="composer">
            <label htmlFor="feedback-note">Your feedback</label>
            <textarea
              id="feedback-note"
              aria-label="Feedback"
              value={note}
              onChange={(e) => set(e.target.value)}
            />
            {note.trim() && (
              <a
                download="feedback.txt"
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(note)
                }
              >
                Download note ↓
              </a>
            )}
          </div>
        ) : (
          <div className="folio">
            <small>START HERE</small>
            <h2>Try it with fictional data.</h2>
            <a className="primary" href="/register">
              Create account →
            </a>
          </div>
        )}
        <footer className="site-footer">
          <Brand />
          <Directory />
          <a href="/">Back to home ↑</a>
        </footer>
      </main>
    </div>
  );
}

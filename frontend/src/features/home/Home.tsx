import { Journey } from "../Story";
import { Directory } from "../Public";
import { useState } from "react";
import {
  Menu,
  X,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Waypoints,
  Check,
  ScanLine,
  Layers3,
  Compass,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { get } from "../../api/client";
import { Brand } from "../../Brand";

const stories = [
  [
    "Web Developer",
    "React",
    "JavaScript",
    "TypeScript",
    "Build a typed component library.",
  ],
  [
    "Data Scientist",
    "Python",
    "SQL",
    "Machine Learning",
    "Train a classifier and measure its errors.",
  ],
  [
    "Graphic Designer",
    "Illustrator",
    "InDesign",
    "Photoshop",
    "Compose a poster using image masks.",
  ],
];
const workflow = [
  [
    "Read your résumé",
    "Upload PDF, DOCX or an image. Review highlighted skills in their original context, correct the extraction and import only the evidence you trust.",
    ScanLine,
  ],
  [
    "Build a skill inventory",
    "Group skills by discipline. Add tools you use outside work and rate your own experience.",
    Layers3,
  ],
  [
    "Explore related roles",
    "Compare your tools with five occupational families. Open a recommendation to see how individual skills influence the score.",
    Compass,
  ],
  [
    "Find the gaps",
    "Paste a job description to separate required and preferred skills. Compare exact matches with nearby concepts.",
    Waypoints,
  ],
] as const;
export function Home() {
  const [active, set] = useState(0),
    [step, pick] = useState(0),
    [open, toggle] = useState(false);
  const [role, a, b, gap, project] = stories[active];
  const Icon = workflow[step][2];
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) =>
      get("/health", z.object({ status: z.literal("ok") }), signal),
    retry: false,
  });
  return (
    <div className="ascent">
      <header>
        <div className="bound">
          <Brand />
          <button
            className="navtoggle"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav className={open ? "shown" : ""} onClick={() => toggle(false)}>
            <a href="/features">Product</a>
            <a href="#preview">Try a demo</a>
            <a href="/technology">Inside the AI</a>
            <a href="/explore">Explorer</a>
            <a href="/login">Log in</a>
            <a className="primary" href="/register">
              Get started <ArrowRight />
            </a>
          </nav>
        </div>
      </header>
      <main className="bound">
        <section className="summit">
          <div>
            <small>
              <span /> CAREER INTELLIGENCE
            </small>
            <h1>
              Build a career
              <br />
              <em>with evidence.</em>
            </h1>
            <p>
              Turn your résumé into a map of your skills. Discover roles that
              fit and see exactly what to learn next.
            </p>
            <div className="actions">
              <a className="primary" href="/register">
                Build my profile <ArrowRight />
              </a>
              <a href="#preview">
                Explore demo <ChevronRight />
              </a>
            </div>
            <sub>
              <ShieldCheck /> Local search · Optional AI generation
            </sub>
          </div>
          <div className="sculpt">
            <div className="float">
              <small>ROLE PREVIEW / FICTIONAL</small>
              <h3>{role}</h3>
              <div className="segments">
                <i />
                <i />
                <i />
              </div>
              <div className="row">
                <b>2 skills shared</b>
                <button
                  aria-label="Next example"
                  onClick={() => set((active + 1) % 3)}
                >
                  <ArrowRight />
                </button>
              </div>
            </div>
          </div>
        </section>
        <section id="product" className="journey">
          <div>
            <small>01 / THE WORKFLOW</small>
            <h2>
              From experience <br />
              to <em>direction.</em>
            </h2>
            <img
              src="/study.svg"
              alt=""
              width="300"
              style={{ maxWidth: "100%" }}
            />
          </div>
          <div>
            {workflow.map(([name], i) => (
              <button
                key={name}
                aria-pressed={step === i}
                onClick={() => pick(i)}
              >
                0{i + 1} {name}
                <ChevronRight />
              </button>
            ))}
          </div>
          <article aria-live="polite">
            <Icon />
            <h3>{workflow[step][0]}</h3>
            <p>{workflow[step][1]}</p>
          </article>
        </section>
        <Journey />
        <section id="preview">
          <small>02 / INTERACTIVE EXAMPLE · FICTIONAL</small>
          <h2>One skill closer.</h2>
          <div className="samples">
            <div>
              {stories.map(([name], i) => (
                <button
                  key={name}
                  onClick={() => set(i)}
                  aria-pressed={active === i}
                >
                  {name}
                  <ArrowRight />
                </button>
              ))}
            </div>
            <article aria-live="polite">
              <small>SUGGESTED ROLE</small>
              <h2>{role}</h2>
              <p>
                <Check /> {a} <Check /> {b}
              </p>
              <div className="segments">
                <i />
                <i />
                <i />
              </div>
              <p>2 of 3 sample skills · Gap in {gap}</p>
              <h3>{project}</h3>
            </article>
          </div>
        </section>
        <section className="science" id="science">
          <small>03 / UNDER THE SURFACE</small>
          <h2>See how it works.</h2>
          <a href="/technology">Explore the technology →</a>
          <div>
            <article>
              <h3>Document → Evidence</h3>
              <p>
                Text extraction and RapidOCR recover lines from documents.
                Review keywords alongside the source.
              </p>
            </article>
            <article>
              <h3>Skills → Roles</h3>
              <p>
                A local neural network trained on O*NET tools scores
                occupational families. Editorial checklists refine the role
                order.
              </p>
            </article>
            <article>
              <h3>Language → Similarity</h3>
              <p>
                MiniLM compares meaning locally. Semantic neighbors stay
                separate from confirmed matches.
              </p>
            </article>
          </div>
        </section>
        <section className="expedition">
          <div>
            <small>04 / CAREER EXPLORER</small>
            <h2>
              What connects
              <br />
              your <em>skills?</em>
            </h2>
            <p>
              Follow a role to its tools, then trace a skill back to its
              foundations.
            </p>
            <a className="primary" href="/explore">
              Open interactive graph ↗
            </a>
          </div>
          <div className="folio">
            <small>EXAMPLE PATH / WEB</small>
            {["Web Developer", "React", "JavaScript", "HTML"].map((n, i) => (
              <details key={n}>
                <summary>
                  0{i + 1} {n}
                </summary>
                {
                  [
                    "Explore core tools and related roles.",
                    "Break a screen into components.",
                    "Practice the events behind a form.",
                    "Start with semantic structure.",
                  ][i]
                }
              </details>
            ))}
          </div>
        </section>
        <section className="expedition">
          <div>
            <small>05 / PRACTICE INTO PROGRESS</small>
            <h2>
              Build, test, <em>revise.</em>
            </h2>
            <img src="/study.svg" width="280" alt="" />
          </div>
          <div>
            {[
              [
                "01 · Learn",
                "Explore a skill map, ask for a walkthrough in English or Malayalam and save study notes.",
              ],
              [
                "02 · Test",
                "Take a timed quiz. Review explanations and revisit weak topics. Written practice uses an advisory rubric.",
              ],
              [
                "03 · Prepare",
                "Build a résumé, rehearse interviews and compare job requirements with verified tools.",
              ],
              [
                "04 · Track",
                "Move applications across your board. Schedule local revision tasks and review drafts before sharing.",
              ],
            ].map(([a, b]) => (
              <details key={a}>
                <summary>{a}</summary>
                <p>{b}</p>
              </details>
            ))}
            <a href="/openings">Browse public remote roles ↗</a>
          </div>
        </section>
        <section id="faq">
          <a href="/privacy">Privacy and data controls ↗</a>
          <small>COMMON QUESTIONS</small>
          <h2>Before you start.</h2>
          {[
            [
              "Where does my information go?",
              "This local prototype stores account information, extracted résumé content and saved analyses in local MongoDB. External AI receives selected context only with your consent. Use fictional data while testing.",
            ],
            [
              "Does a high score mean I’ll get hired?",
              "No. Scores describe tool overlap and occupational patterns. They cannot verify proficiency, experience or employment prospects.",
            ],
            [
              "Can I remove an analysis?",
              "Delete documents and saved jobs separately. Imported skills remain in your inventory until removed there.",
            ],
            [
              "Is there a personal AI coach?",
              "The assistant offers local evidence and optional generation. The learning workspace connects prerequisite study to timed practice. Résumé review, role exploration and job comparisons are available today.",
            ],
          ].map(([q, answer]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <Directory />
      </main>
      <footer className="bound">
        <Brand />
        <a href="/login">Log in</a>
        <a href="/register">Create account ↗</a>
        <div role="status">
          {health.isFetching
            ? "Checking API…"
            : health.isError
              ? "API unavailable"
              : "API connected"}{" "}
          <button onClick={() => void health.refetch()}>Check again</button>
        </div>
      </footer>
    </div>
  );
}

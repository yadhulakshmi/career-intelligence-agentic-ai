import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileSearch,
  Briefcase,
  ChartNoAxesCombined,
  MessagesSquare,
} from "lucide-react";

const steps = [
  [
    "Discover",
    "Find a direction",
    "Explore a role in the career graph and compare its required tools with your inventory. Search remote listings separately through Remotive.",
    "Career Explorer",
    "/explore",
    Compass,
  ],
  [
    "Assess",
    "Check the evidence",
    "Review extracted résumé lines before adding skills. A timed assessment records what you answered and shows which topics need another attempt.",
    "See the workflow",
    "/how-it-works",
    FileSearch,
  ],
  [
    "Learn",
    "Plan a week of practice",
    "Start with prerequisites. Adjust weekly hours, save notes in English or Malayalam and revisit the topics you missed.",
    "Browse exercises",
    "/resources",
    BookOpen,
  ],
  [
    "Prepare",
    "Rehearse the conversation",
    "Practice one question at a time. Review the follow-up, revise the answer and shape a résumé around confirmed facts.",
    "Explore preparation tools",
    "/features",
    MessagesSquare,
  ],
  [
    "Apply",
    "Review the exact package",
    "Compare requirements, choose saved document versions and review the recipient and message. Open a draft or an official listing and record your own submission.",
    "See remote jobs",
    "/openings",
    Briefcase,
  ],
  [
    "Grow",
    "Track what changed",
    "Compare recent assessments and milestones. Your weekly report summarizes activity and identifies the next revision topic.",
    "Create a workspace",
    "/register",
    ChartNoAxesCombined,
  ],
] as const;

export function Journey() {
  const [active, set] = useState(0);
  const [name, title, body, cta, href, Icon] = steps[active];
  return (
    <section className="pathway" id="journey">
      <div>
        <small>THE CAREER WORKSPACE</small>
        <h2>From a goal to a weekly plan.</h2>
        <div className="pathnav">
          {steps.map(([label, , , , , Glyph], i) => (
            <button
              key={label}
              aria-pressed={active === i}
              onClick={() => set(i)}
            >
              <Glyph />
              {label}
            </button>
          ))}
        </div>
      </div>
      <article aria-live="polite">
        <Icon />
        <small>{name}</small>
        <h3>{title}</h3>
        <p>{body}</p>
        <a href={href}>
          {cta} <ArrowRight />
        </a>
      </article>
    </section>
  );
}

const technology = [
  [
    "Document processing",
    "PDF and Word parsing recover text. RapidOCR reads scans and images. Layout and heading signals help identify sections. Rule-based named entity recognition finds roles, organizations and education. Verify names against the original line.",
  ],
  [
    "Occupational learning",
    "A multilayer perceptron learned five occupational families from 240 O*NET profiles. The model uses 950 binary technology features. Role ordering combines weighted checklist coverage (65%) with the family signal (35%).",
  ],
  [
    "Explainability",
    "Remove one skill at a time to inspect its effect on the family score. Global permutation importance measures validation performance after shuffling a feature. Neither establishes causality.",
  ],
  [
    "Embedding search",
    "MiniLM embeds résumé text, skills and questions. Cosine similarity compares meaning. BM25 finds keyword matches and reciprocal rank fusion combines the two lists. Exact matching remains visible separately.",
  ],
  [
    "Retrieval and reranking",
    "A second pass compares semantic similarity, term coverage and fusion scores. The personal evaluation showed no ranking gain, so the served search uses hybrid ordering. Only 10 of 14 authored questions returned relevant cited evidence.",
  ],
  [
    "Graph RAG",
    "Two-hop traversal adds prerequisites and relationships to retrieved passages. The personal graph distinguishes self-reported facts, stored results and derived gaps. Inspect the relationship source before using it.",
  ],
  [
    "Structured generation",
    "The optional language model returns structured content. Schema checks reject malformed output and unknown citation IDs. Private assistant turns show selected source excerpts. Public generation may still make unsupported claims.",
  ],
  [
    "Agent tools",
    "A consented planner selects up to four allowed tools. Specialists use local services for research, learning, matching and draft preparation. A person reviews each external handoff. The local scheduler requires a running backend.",
  ],
  [
    "Experimental fine-tuning",
    "The BERT Tiny experiment updated the final projection and classification head. Test macro F1 fell from 0.734 to 0.717. Live recommendations use the separately trained MLP.",
  ],
  [
    "Evaluation limits",
    "The MLP achieved 0.777 macro F1 on 49 held-out occupations. These profiles reflect US technology lists. The evaluation measures family classification and does not establish individual suitability or hiring likelihood.",
  ],
] as const;

const chapters: Record<string, readonly (readonly [string, string])[]> = {
  features: steps.map(([name, title, body]) => [name + " · " + title, body]),
  technology,
  "how-it-works": [
    [
      "Bring a sample document",
      "Start with a fictional PDF, DOCX or image. Check the original line, correct extraction errors and confirm only the skills you recognize.",
    ],
    [
      "Compare two roles",
      "Look at required and preferred skills separately. Try a hypothetical skill in the simulator to see how practice time changes without changing your inventory.",
    ],
    [
      "Build your study plan",
      "Choose an exercise, follow prerequisite links and approve the schedule. The plan uses half-hour tasks and recent assessment evidence.",
    ],
    [
      "Test and revise",
      "Save your answers during the timed session. After submission, review the key and explanations. Written and coding rubrics are advisory and submitted code never runs.",
    ],
    [
      "Prepare and review",
      "Practice a follow-up question. Edit a draft, compare versions and export the final document. Confirm an exact package before opening the mail composer.",
    ],
    [
      "Record progress",
      "Mark a submission only after you have completed it. Review milestones and save a report of the last seven days.",
    ],
  ],
  about: [
    [
      "Why evidence matters",
      "A résumé can mention a technology without demonstrating proficiency. The workspace keeps self-ratings, confirmed tools and scored questions separate.",
    ],
    [
      "The occupational foundation",
      "Five families come from the US O*NET 29.3 database. The role checklists are curated introductions. Use them to identify practice areas and compare alternatives.",
    ],
    [
      "The local prototype",
      "The web interface connects to a local API and MongoDB. Use fictional data while evaluating the project. Optional AI generation uses an external service only when selected.",
    ],
  ],
  faq: [
    [
      "Can I use local search without a provider key?",
      "Yes. With the backend and cached models available, local search, role comparisons and the graph work without a generation key.",
    ],
    [
      "Can I trust a role score as a hiring prediction?",
      "No. Scores measure overlap and occupational patterns. Review actual job requirements and your own experience.",
    ],
    [
      "Does finishing a lesson prove mastery?",
      "No. Study activity and assessment results are tracked separately. Written and coding practice uses advisory feedback.",
    ],
    [
      "What happens if I delete a résumé?",
      "Imported skills, indexed copies, saved analyses and cited excerpts may remain. Remove each separately.",
    ],
    [
      "Does the system submit applications?",
      "You review an exact package and open the listing or draft. You complete the submission and record it yourself.",
    ],
    [
      "Do schedules work when the server is off?",
      "The backend must be running. When it resumes, missed slots can be combined into one run. Fixed timezone offsets require manual adjustment for daylight saving.",
    ],
  ],
  privacy: [
    [
      "Local records",
      "MongoDB holds profile details, extracted lines, saved documents, indexed snippets, conversations and practice results. A database administrator can read local records. Use fictional inputs.",
    ],
    [
      "External generation",
      "You choose when to use the provider. Personal context requires explicit consent. Check selected documents and avoid sensitive details. Pattern redaction cannot catch everything.",
    ],
    [
      "Voice practice",
      "Microphone input is optional. Your browser may send audio to a speech service. Type instead if you prefer. The app stores submitted answers.",
    ],
    [
      "Removal and retention",
      "Delete the indexed copy to remove its vectors. Its original document and prior conversations are separate. Delete chats, saved packages and analyses independently to remove copied evidence.",
    ],
    [
      "External destinations",
      "Opening an approved draft hands text to your mail client. Attachments are downloaded separately. Following a listing or study reference leaves the workspace.",
    ],
  ],
  contact: [
    [
      "What to include",
      "Describe the screen, the action and the result. Mention the browser and screen size if a layout issue occurred.",
    ],
    [
      "Before sharing",
      "Remove account details and private text. Download the note and choose how to share it yourself.",
    ],
  ],
  resources: [
    [
      "Practice with a reference",
      "Choose an exercise below and try it without notes. Compare the result with the linked documentation, then test your understanding in the Exam Center.",
    ],
  ],
  explore: [
    [
      "Reading the map",
      "Select a role, then choose a connected tool. The relationship panel shows the direction of each link. Use the list to navigate with a keyboard.",
    ],
  ],
  openings: [
    [
      "Finding a match",
      "Read the original listing and check location restrictions. Listings come from Remotive and may be delayed. In your workspace, compare the requirements with confirmed skills.",
    ],
  ],
};
export function Chapters({ slug }: { slug: string }) {
  const items = chapters[slug];
  if (!items) return null;
  if (slug === "faq")
    return (
      <section className="questions">
        {items.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    );
  return (
    <section className={"chapters " + slug}>
      {items.length > 2 && (
        <nav aria-label="On this page">
          {items.map(([title], i) => (
            <a href={"#chapter-" + i} key={title}>
              {title}
            </a>
          ))}
        </nav>
      )}
      <div>
        {items.map(([title, text], i) => (
          <article key={title} id={"chapter-" + i}>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

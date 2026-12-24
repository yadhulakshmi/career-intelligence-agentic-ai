import { useBlocker, useLocation } from "react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { downloadDocx, request } from "../api/client";
import { useLibrary, type Analysis } from "./library";
import type { Job } from "./Career";
import type { Entry, Store } from "./records";
import {
  flatten,
  printNote,
  section,
  type Layout,
  type Snapshot,
} from "./documentLayout";

const purposes = [
  "Professional résumé",
  "ATS-friendly résumé",
  "Job-specific résumé",
  "Cover letter",
  "Application email",
  "Recruiter outreach",
  "Follow-up email",
  "LinkedIn About",
  "LinkedIn headline",
  "Portfolio project",
  "Professional biography",
  "Career development report",
  "Learning progress report",
  "Study notes",
  "Interview report",
];
const templates = [
  ["Classic", "Balanced, single-column"],
  ["Executive", "Prominent heading and section accents"],
  ["Minimal", "Compact type and restrained styling"],
  ["ATS", "Linear sections and plain headings"],
];
const resumeSections = [
  "Contact",
  "Professional summary",
  "Technical skills",
  "Work experience",
  "Education",
  "Projects",
  "Certifications",
  "Achievements",
  "Professional links",
];
const emptyLayout: Layout = { sections: [], paper: "A4", margin: "Normal" };
const newLayout = () => ({
  ...emptyLayout,
  sections: resumeSections.map((s) => section(s)),
});
function documentDraft(
  title: string,
  layout: Layout,
  tag: string,
  stage: string,
  related: string,
) {
  return {
    title,
    kind: "document",
    body: flatten(layout.sections),
    layout,
    tag,
    stage,
    related,
  };
}
const actions = [
  "Draft",
  "Professionalize",
  "Correct grammar",
  "Simplify",
  "Expand",
  "Shorten",
  "Rewrite",
  "Change tone",
  "Summarize",
  "Tailor",
];

export default function Documents({ store }: { store: Store }) {
  const automationDraft = useLocation().state?.automationDraft;
  const [current, open] = useState<Entry>(),
    [title, name] = useState("Résumé"),
    [layout, setLayout] = useState<Layout>({
      ...emptyLayout,
      sections:
        typeof automationDraft === "string"
          ? [section("Proposed draft", automationDraft.slice(0, 12000))]
          : resumeSections.map((s) => section(s)),
    });
  const [purpose, pickPurpose] = useState(purposes[0]),
    [template, pickTemplate] = useState("Classic"),
    [job, setJob] = useState("");
  const [search, filter] = useState(""),
    [kind, filterKind] = useState("All"),
    [version, setVersion] = useState(0);
  const [source, pickSource] = useState(""),
    [candidate, setCandidate] = useState("");
  const [action, setAction] = useState(actions[0]),
    [tone, setTone] = useState("Direct"),
    [consent, setConsent] = useState(false),
    [proposal, setProposal] = useState<{ draft: string; review: string[] }>(),
    [pending, working] = useState(false),
    [error, report] = useState("");
  const jobs = useQuery({
    queryKey: ["/jobs", store.user.email, null],
    queryFn: () => request<Job[]>("/jobs"),
  });
  const library = useLibrary();
  const resume = useQuery({
    queryKey: ["resume-import", store.user.email, source],
    queryFn: () => request<Analysis>("/resumes/" + encodeURIComponent(source)),
    enabled: !!source,
  });
  const findings =
    resume.data?.findings.filter((f) => f.decision !== "rejected") || [];
  const sections = layout.sections;
  const body = flatten(sections);
  const data = documentDraft(title, layout, purpose, template, job);
  const [saved, markSaved] = useState(() => JSON.stringify(data));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const persisted = current;
  const dirty = JSON.stringify(data) !== saved;
  const busy = saving || store.update.isPending;
  const conflict =
    current &&
    store.query.isSuccess &&
    !store.items.some((r) => r.id === current.id && r.rev <= current.rev);
  const blocker = useBlocker(dirty || saving);
  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (saving) return;
    if (!dirty || confirm("Leave and discard unsaved edits?"))
      blocker.proceed();
    else blocker.reset();
  }, [blocker, dirty, saving]);
  const compatible = (stage: string) =>
    templates.some(([value]) => value === stage) ? stage : "Classic";
  const updateSections = (next: Layout["sections"]) =>
    setLayout({ ...layout, sections: next });
  const updateSection = (
    index: number,
    next: Partial<Layout["sections"][number]>,
  ) =>
    updateSections(
      sections.map((s, i) => (i === index ? { ...s, ...next } : s)),
    );
  const layoutFor = (saved: Layout | null | undefined, text: string) =>
    saved?.sections.length
      ? saved
      : { ...emptyLayout, sections: [section("", text)] };
  function load(r: Entry) {
    if (busy || (dirty && !confirm("Discard unsaved edits?"))) return;
    setFailed(false);
    setRestoring(false);
    const restored = layoutFor(r.data.layout, r.data.body);
    markSaved(
      JSON.stringify(
        documentDraft(
          r.title,
          restored,
          r.data.tag || purposes[0],
          compatible(r.data.stage),
          r.data.related || "",
        ),
      ),
    );
    open(r);
    name(r.title);
    setLayout(restored);
    pickPurpose(r.data.tag || purposes[0]);
    pickTemplate(compatible(r.data.stage));
    setJob(r.data.related || "");
    setVersion(0);
    setProposal(undefined);
  }
  function create() {
    if (busy || (dirty && !confirm("Discard unsaved edits?"))) return;
    setFailed(false);
    setRestoring(false);
    const draft = newLayout();
    markSaved(
      JSON.stringify(
        documentDraft("Résumé", draft, purposes[0], "Classic", ""),
      ),
    );
    open(undefined);
    name("Résumé");
    setLayout(draft);
    pickPurpose(purposes[0]);
    pickTemplate("Classic");
    setJob("");
    setProposal(undefined);
  }
  function restore(s: Snapshot) {
    setRestoring(true);
    if (s.title) name(s.title);
    setLayout(layoutFor(s.layout, s.body));
    pickTemplate(compatible(s.stage));
    pickPurpose(s.tag || purposes[0]);
    setJob(s.related || "");
  }
  function move(i: number, delta: number) {
    const next = [...sections];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    updateSections(next);
  }
  function append(heading: string, text: string) {
    const index = sections.findIndex((s) => s.title === heading);
    if (index >= 0)
      updateSection(index, {
        text: [sections[index].text, text].filter(Boolean).join("\n"),
      });
    else if (sections.length < 16)
      updateSections([...sections, section(heading, text)]);
  }
  async function suggest() {
    if (!consent) return;
    working(true);
    report("");
    setProposal(undefined);
    try {
      setProposal(
        await request(
          "/studio/documents/propose",
          "POST",
          {
            action,
            purpose,
            tone,
            text: body,
            job_id: job || null,
            consent: true,
          },
          store.user.csrf,
        ),
      );
    } catch {
      report("A proposal could not be verified. Your document is unchanged.");
    } finally {
      working(false);
      setConsent(false);
    }
  }
  const records = store.items.filter(
    (r) =>
      r.kind === "document" &&
      r.title.toLowerCase().includes(search.toLowerCase()) &&
      (kind === "All" || kind === r.data.tag),
  );
  const oldVersions = persisted?.data.snapshots || [];
  const older = (persisted?.data.versions || [])
    .slice(oldVersions.length)
    .map((text) => ({
      title: null,
      body: text,
      layout: null,
      stage: template,
      tag: purpose,
      related: job,
      modified: null,
    }));
  const versions = [...oldVersions, ...older],
    selectedVersion = versions[version];
  const selectedJob = jobs.data?.find((r) => r.id === job);
  const matched =
    selectedJob?.required.filter((s) =>
      store.user.profile.skills.some(
        (k) => k.name.toLowerCase() === s.toLowerCase(),
      ),
    ) || [];
  const oversize =
    body.length > 12000 ||
    sections.reduce((n, s) => n + s.title.length + s.text.length, 0) > 12000;
  const valid = title.trim() && !oversize;
  async function saveDocument(autosave: boolean, copy = false) {
    if (busy || !valid) return;
    const draft = copy
      ? { ...data, title: title.slice(0, 110) + " copy" }
      : data;
    setSaving(true);
    try {
      const next = await store.save(
        { ...draft, autosave },
        copy ? undefined : current,
      );
      open(next);
      if (copy) name(draft.title);
      markSaved(JSON.stringify(draft));
      setVersion(0);
      setFailed(false);
      setRestoring(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    if (!dirty || busy || !valid || failed || restoring || conflict) return;
    const timer = window.setTimeout(() => void saveDocument(true), 1600);
    return () => window.clearTimeout(timer);
  });
  return (
    <>
      <section className="panel document-library">
        <h2 id="draft-library">Document library</h2>
        <p>
          Drafts save after a short pause. Save a restored version explicitly.
          DOCX uses the saved revision and PDF includes current edits.
        </p>
        <div className="section-nav">
          <a href="#draft-editor">Edit sections</a>
          <a href="#draft-preview">Preview and export</a>
          <a href="#draft-versions">Version history</a>
        </div>
        <div className="fieldgrid">
          <label>
            Search documents
            <input value={search} onChange={(e) => filter(e.target.value)} />
          </label>
          <label>
            Filter purpose
            <select value={kind} onChange={(e) => filterKind(e.target.value)}>
              {[
                "All",
                ...new Set(
                  store.items
                    .filter((r) => r.kind === "document")
                    .map((r) => r.data.tag),
                ),
              ].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="picks">
          <button onClick={create}>New document</button>
          {records.map((r) => (
            <button
              key={r.id}
              aria-pressed={r.id === current?.id}
              onClick={() => load(r)}
            >
              {r.title}
            </button>
          ))}
        </div>
        {!records.length && <p>No matching documents.</p>}
      </section>
      <div className="splitview">
        <div>
          <section className="panel">
            <label>
              Document title
              <input
                maxLength={120}
                value={title}
                onChange={(e) => name(e.target.value)}
              />
            </label>
            <div className="fieldgrid">
              <label>
                Purpose
                <select
                  value={purpose}
                  onChange={(e) => pickPurpose(e.target.value)}
                >
                  {[...new Set([...purposes, purpose])].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                Tailor for
                <select value={job} onChange={(e) => setJob(e.target.value)}>
                  <option value="">No saved job</option>
                  {jobs.data?.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {selectedJob && (
              <p>
                Confirmed required skills · {matched.join(", ") || "None"}.
                Still to review ·{" "}
                {selectedJob.required
                  .filter((s) => !matched.includes(s))
                  .join(", ") || "None"}
                .
              </p>
            )}
            {matched.length > 0 && (
              <button
                onClick={() => {
                  if (
                    confirm("Add these confirmed skills to the skills section?")
                  )
                    append("Technical skills", matched.join(", "));
                }}
              >
                Add matching confirmed skills
              </button>
            )}
            <details>
              <summary>Import recognized information</summary>
              <label>
                Analyzed résumé
                <select
                  value={source}
                  onChange={(e) => {
                    pickSource(e.target.value);
                    setCandidate("");
                  }}
                >
                  <option value="">Choose a résumé</option>
                  {library.query.data?.map((r, i) => (
                    <option key={r.id} value={r.id}>
                      {r.format.toUpperCase()} analysis {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Recognized finding
                <select
                  value={candidate}
                  onChange={(e) => setCandidate(e.target.value)}
                >
                  <option value="">Choose one finding</option>
                  {findings.map((f, i) => (
                    <option key={i} value={i}>
                      {f.kind} · {f.correction || f.value}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={candidate === ""}
                onClick={() => {
                  const f = findings[+candidate];
                  if (
                    f &&
                    confirm(
                      "Add this finding to the draft after reviewing its accuracy?",
                    )
                  )
                    append(
                      f.kind === "Skill"
                        ? "Technical skills"
                        : "Imported information",
                      f.correction || f.value,
                    );
                }}
              >
                Confirm and append
              </button>
            </details>
            <h3 id="draft-editor">Sections</h3>
            {sections.map((s, i) => (
              <details key={i} open={i === 0 ? true : undefined}>
                <summary>
                  {s.title || "Body"}
                  {!s.visible ? " · Hidden" : ""}
                </summary>
                <label>
                  Section heading
                  <input
                    value={s.title}
                    maxLength={200}
                    onChange={(e) =>
                      updateSection(i, { title: e.target.value })
                    }
                  />
                </label>
                <label>
                  Section text
                  <textarea
                    rows={5}
                    maxLength={12000}
                    value={s.text}
                    onChange={(e) => updateSection(i, { text: e.target.value })}
                  />
                </label>
                <div className="actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={s.visible}
                      onChange={(e) =>
                        updateSection(i, { visible: e.target.checked })
                      }
                    />{" "}
                    Show in output
                  </label>
                  <button disabled={i === 0} onClick={() => move(i, -1)}>
                    Move up
                  </button>
                  <button
                    disabled={i === sections.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    Move down
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Remove this section from the editor?"))
                        updateSections(sections.filter((_, j) => i !== j));
                    }}
                  >
                    Remove
                  </button>
                </div>
              </details>
            ))}
            <button
              disabled={sections.length >= 16}
              onClick={() =>
                updateSections([...sections, section("Additional section")])
              }
            >
              Add section
            </button>
            <div className="actions">
              <button
                className="primary"
                disabled={!valid || busy || !!conflict}
                onClick={() => void saveDocument(false)}
              >
                Save document
              </button>
              <button
                disabled={!valid || busy}
                onClick={() => void saveDocument(false, true)}
              >
                Duplicate
              </button>
              {current && (
                <button
                  disabled={busy || dirty || !!conflict}
                  onClick={() => {
                    if (confirm("Delete this document and its history?"))
                      void store.update
                        .mutateAsync({
                          path: "/" + current.id + "?rev=" + current.rev,
                          method: "DELETE",
                        })
                        .then(() => {
                          open(undefined);
                          markSaved(JSON.stringify(data));
                        })
                        .catch(() => setFailed(true));
                  }}
                >
                  Delete saved document
                </button>
              )}
            </div>
            {oversize && (
              <p role="alert">Keep all sections within 12,000 characters.</p>
            )}
          </section>
          <section className="panel">
            <h3>Writing desk</h3>
            <div className="fieldgrid">
              <label>
                Action
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                >
                  {actions.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label>
                Tone
                <select value={tone} onChange={(e) => setTone(e.target.value)}>
                  {["Direct", "Formal", "Warm"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              Send the first 6,000 characters of visible draft text and the
              required skills for tailoring to the AI service
            </label>
            <button
              disabled={!consent || pending}
              onClick={() => void suggest()}
            >
              {pending ? "Preparing proposal…" : "Generate proposal"}
            </button>
            {error && <p role="alert">{error}</p>}
            {proposal && (
              <div>
                <h4>Proposed wording</h4>
                <div className="papertext">{proposal.draft}</div>
                <ul>
                  {proposal.review.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <p>
                  Check every claim against your records before applying or
                  exporting.
                </p>
                <button
                  disabled={sections.length >= 16 || busy}
                  onClick={() => {
                    if (
                      confirm("Add the proposal as a new section for editing?")
                    ) {
                      append("AI writing proposal", proposal.draft);
                      setProposal(undefined);
                    }
                  }}
                >
                  Append as new section
                </button>
                <button onClick={() => setProposal(undefined)}>
                  Discard proposal
                </button>
              </div>
            )}
          </section>
        </div>
        <section id="draft-preview" className="document-preview">
          <div className="panel">
            <h3>Template gallery</h3>
            <div className="picks">
              {templates.map(([t, label]) => (
                <button
                  key={t}
                  aria-pressed={t === template}
                  onClick={() => pickTemplate(t)}
                >
                  <strong>{t}</strong>
                  <br />
                  {label}
                </button>
              ))}
            </div>
            <div className="fieldgrid">
              <label>
                Paper
                <select
                  value={layout.paper}
                  onChange={(e) =>
                    setLayout({
                      ...layout,
                      paper: e.target.value as Layout["paper"],
                    })
                  }
                >
                  <option>A4</option>
                  <option>Letter</option>
                </select>
              </label>
              <label>
                Margins
                <select
                  value={layout.margin}
                  onChange={(e) =>
                    setLayout({
                      ...layout,
                      margin: e.target.value as Layout["margin"],
                    })
                  }
                >
                  <option>Normal</option>
                  <option>Compact</option>
                </select>
              </label>
            </div>
            {template === "ATS" && (
              <p>
                Simple headings and one reading column. Compatibility depends on
                the receiving system.
              </p>
            )}
          </div>
          <article className={"proof " + template}>
            <h2>{title}</h2>
            {sections
              .filter((s) => s.visible)
              .map((s, i) => (
                <section key={i}>
                  {s.title && <h3>{s.title}</h3>}
                  <div className="papertext">{s.text}</div>
                </section>
              ))}
          </article>
          <div className="actions">
            <button onClick={() => printNote(title, body, layout, template)}>
              Save PDF via print
            </button>
            <button
              disabled={!persisted || dirty || busy || !!conflict}
              onClick={() =>
                persisted &&
                void downloadDocx(persisted.id, persisted.title).catch(() =>
                  store.notify("DOCX export failed."),
                )
              }
            >
              Download saved DOCX
            </button>
          </div>
          <p role="status">
            {saving
              ? "Saving…"
              : conflict
                ? "A newer revision exists. Duplicate to keep your edits or reopen the saved version."
                : failed
                  ? "Save failed. Your edits are still here. Retry or duplicate the draft."
                  : dirty
                    ? restoring
                      ? "Restoration pending. Save document to confirm."
                      : "Unsaved changes"
                    : persisted
                      ? "Last saved · revision " + persisted.rev
                      : "New draft"}
          </p>
          <details>
            <summary id="draft-versions">
              Version history · {versions.length}
            </summary>
            {selectedVersion ? (
              <>
                <label>
                  Previous version
                  <select
                    value={version}
                    onChange={(e) => setVersion(+e.target.value)}
                  >
                    {versions.map((v, i) => (
                      <option key={i} value={i}>
                        {v.modified
                          ? new Date(v.modified * 1000).toLocaleString()
                          : "Earlier version " + (i + 1)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="papertext">{selectedVersion.body}</div>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "Load this version into the editor? Save to publish the restoration.",
                      )
                    )
                      restore(selectedVersion);
                  }}
                >
                  Restore into editor
                </button>
              </>
            ) : (
              <p>Save another revision to compare changes.</p>
            )}
          </details>
        </section>
      </div>
    </>
  );
}

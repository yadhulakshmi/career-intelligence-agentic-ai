import { useState } from "react";
import { Link } from "react-router";
import {
  FileUp,
  FileText,
  Trash2,
  RotateCcw,
  Check,
  X,
  ScanLine,
  ArrowUpRight,
} from "lucide-react";
import {
  Dialog,
  DialogActions,
  DialogTitle,
  Button,
  LinearProgress,
} from "@mui/material";
import { useAccount } from "../account";
import { useLibrary, failure, type Analysis, type Finding } from "./library";
function Evidence({
  item,
  doc,
  review,
  busy,
}: {
  item: Finding;
  doc: Analysis;
  review: (d: Finding["decision"], v: string) => void;
  busy: boolean;
}) {
  const [value, set] = useState(item.correction ?? item.value);
  const source = doc.lines[item.line];
  return (
    <details className="finding">
      <summary>
        <span>{item.correction || item.value}</span>
        <span className={"tag " + item.decision}>
          {item.decision === "pending" ? item.kind : item.decision}
        </span>
      </summary>
      <sub>
        {source.section} · p. {source.page} · {item.method}
      </sub>
      <blockquote>{source.text}</blockquote>
      {item.decision !== "confirmed" && (
        <>
          <label>
            Correct {item.kind.toLowerCase()}
            <input
              maxLength={120}
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              className="primary"
              disabled={busy || !value.trim()}
              onClick={() => review("confirmed", value)}
            >
              <Check />
              {item.kind === "Skill" ? "Confirm & import" : "Confirm"}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                review(
                  item.decision === "rejected" ? "pending" : "rejected",
                  item.value,
                )
              }
            >
              <X />
              {item.decision === "rejected" ? "Restore" : "Reject"}
            </button>
          </div>
        </>
      )}
    </details>
  );
}
export default function Resume() {
  const { notify } = useAccount();
  const { query, action } = useLibrary();
  const [doc, show] = useState<Analysis>(),
    [busy, set] = useState(""),
    [error, fail] = useState(""),
    [filter, choose] = useState("All"),
    [dialog, ask] = useState(""),
    [drag, hover] = useState(false);
  async function run(path: string, method: string, data?: unknown) {
    if (busy) return;
    set(
      data instanceof File
        ? "Reading document and analyzing evidence…"
        : "Updating library…",
    );
    fail("");
    try {
      const result = await action<Analysis | undefined>(
        "/resumes" + path,
        method,
        data,
      );
      show(result);
      if (method !== "PUT") choose("All");
      if (method === "PUT") notify("Review saved");
    } catch (e) {
      fail(failure(e));
    } finally {
      set("");
    }
  }
  function upload(file?: File) {
    hover(false);
    if (!file) return;
    const kind = file.name.split(".").pop()?.toLowerCase();
    if (
      !kind ||
      !["pdf", "docx", "jpg", "jpeg", "png"].includes(kind) ||
      !file.size ||
      file.size > 5242880
    ) {
      fail("Choose a nonempty PDF, DOCX, PNG or JPEG up to 5 MB.");
      return;
    }
    void run("?kind=" + kind, "POST", file);
  }
  return (
    <div className="library">
      <small>DOCUMENT STUDIO</small>
      <h1>Resume Intelligence</h1>
      <p>
        Trace every finding to its source. Only skills you confirm are added to
        your profile.
      </p>
      <div className="columns">
        <div>
          <div
            className={"drop " + (drag ? "drag" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              hover(true);
            }}
            onDragLeave={() => hover(false)}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files[0]);
            }}
          >
            <FileUp />
            <h3>Drop a résumé here</h3>
            <p>PDF, DOCX, PNG or JPEG · 5 MB · 5 pages</p>
            <label className="primary">
              Choose file
              <input
                disabled={!!busy}
                aria-label="Choose file"
                type="file"
                accept=".pdf,.docx,.png,.jpeg,.jpg"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <sub>
            Processed locally. Extracted text and findings stay in your account
            until deleted. The original file is discarded.
          </sub>
          <h3>Document history</h3>
          {query.isPending ? (
            <LinearProgress />
          ) : query.isError ? (
            <button onClick={() => query.refetch()}>Retry history</button>
          ) : query.data.length ? (
            query.data.map((r) => (
              <button
                key={r.id}
                disabled={!!busy}
                className="record"
                aria-pressed={r.id === doc?.id}
                onClick={() => run("/" + r.id, "GET")}
              >
                <FileText />
                <span>
                  {r.format.toUpperCase()} ·{" "}
                  {new Date(r.created).toLocaleString()}
                  <sub>
                    {r.confirmed} of {r.extracted} skills confirmed
                  </sub>
                </span>
              </button>
            ))
          ) : (
            <p>No saved documents.</p>
          )}
        </div>
        <div className="panel findings">
          {busy && (
            <div role="status">
              {busy}
              <LinearProgress />
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {!doc ? (
            <div className="empty">
              <ScanLine />
              <h2>Review the evidence</h2>
              <p>
                Upload a document or select one from history to inspect
                sections, skills and professional details.
              </p>
            </div>
          ) : (
            <>
              <div className="row">
                <small>ANALYSIS COMPLETE</small>
                <div className="actions">
                  <button
                    aria-label="Reanalyze"
                    disabled={!!busy}
                    onClick={() =>
                      ask(
                        "Reanalyze saved text? This resets reviews. Imported skills remain.",
                      )
                    }
                  >
                    <RotateCcw />
                  </button>
                  <button
                    aria-label="Delete document"
                    disabled={!!busy}
                    onClick={() =>
                      ask(
                        "Delete this document and its findings? Imported skills remain.",
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
              <h2>
                {doc.format.toUpperCase()} · {doc.pages}{" "}
                {doc.pages === 1 ? "page" : "pages"}
              </h2>
              <sub>
                {doc.findings.length} findings ·{" "}
                {doc.findings.filter((f) => f.decision !== "pending").length}{" "}
                reviewed · {doc.method} · {doc.pipeline}
              </sub>
              <div className="actions">
                {doc.sections.map((section) => (
                  <span key={section} className="tag">
                    {section}
                  </span>
                ))}
              </div>
              {doc.warnings.map((w) => (
                <sub key={w}>{w}</sub>
              ))}
              <details>
                <summary>View extracted text</summary>
                {doc.lines.map((line, i) => (
                  <p key={i}>
                    <b>
                      {line.page} · {line.section}
                    </b>{" "}
                    {line.text}
                  </p>
                ))}
              </details>
              <label>
                Filter findings
                <select value={filter} onChange={(e) => choose(e.target.value)}>
                  {["All", ...new Set(doc.findings.map((x) => x.kind))].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <p>
                Review suggestions for errors. Existing skills keep their
                ratings.
              </p>
              {!doc.findings.length && (
                <p>
                  No matching entities. Try a text-based résumé with clear
                  headings.
                </p>
              )}
              {doc.findings.map((f, i) =>
                filter === "All" || filter === f.kind ? (
                  <Evidence
                    key={doc.id + i + f.decision}
                    item={f}
                    doc={doc}
                    busy={!!busy}
                    review={(decision, value) =>
                      run("/" + doc.id + "/review", "PUT", {
                        index: i,
                        decision,
                        correction: value === f.value ? null : value,
                      })
                    }
                  />
                ) : null,
              )}
              <Link to="/app/skills">
                Open skill inventory <ArrowUpRight />
              </Link>
            </>
          )}
        </div>
      </div>
      <Dialog open={!!dialog} onClose={() => ask("")}>
        <DialogTitle>{dialog}</DialogTitle>
        <DialogActions>
          <Button onClick={() => ask("")}>Cancel</Button>
          <Button
            onClick={() => {
              const del = dialog.startsWith("Delete");
              ask("");
              void run(
                "/" + doc?.id + (del ? "" : "/reanalyze"),
                del ? "DELETE" : "POST",
              );
            }}
          >
            Continue
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

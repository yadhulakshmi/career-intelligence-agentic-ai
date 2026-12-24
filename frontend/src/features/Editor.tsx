import { useState, useRef, useEffect } from "react";
import { useBlocker, Link } from "react-router";
import {
  Button,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogActions,
  Chip,
} from "@mui/material";
import { useAccount, type Profile, type Skill } from "../account";
import { ApiError, message } from "../api/client";
import { Brand } from "../Brand";
type Field = [
  Exclude<keyof Profile, "skills" | "step" | "complete">,
  string,
  boolean?,
  string[]?,
  number?,
  number?,
];
const titles = [
  "About you",
  "Education",
  "Skills",
  "Career goals",
  "Learning",
  "Review",
];
const groups: Field[][] = [
  [
    ["name", "Display name", true],
    ["location", "Location"],
    [
      "status",
      "Professional status",
      true,
      ["Student", "Employed", "Self-employed", "Seeking work", "Other"],
    ],
    ["role", "Current role"],
    [
      "level",
      "Experience level",
      true,
      ["Starting out", "Junior", "Mid-level", "Senior", "Lead", "Other"],
    ],
    ["years", "Years of experience", false, undefined, 0, 80],
  ],
  [
    ["qualification", "Highest qualification", true],
    ["field", "Field of study"],
    ["institution", "Institution"],
    ["graduation", "Graduation year", false, undefined, 1900, 2100],
    ["certifications", "Certifications"],
  ],
  [],
  [
    ["target", "Target role", true],
    ["industry", "Target industry"],
    ["interests", "Career interests"],
    ["objective", "Transition objective"],
    [
      "arrangement",
      "Work arrangement",
      true,
      ["Remote", "Hybrid", "On-site", "Flexible"],
    ],
  ],
  [
    ["hours", "Hours per week", true, undefined, 1, 168],
    [
      "format",
      "Learning format",
      true,
      ["Courses", "Books", "Projects", "Mentoring", "Mixed"],
    ],
    ["timeline", "Target timeline", true],
    ["priorities", "Learning priorities"],
    ["budget", "Budget preference"],
  ],
];
const blank: Skill = {
  name: "",
  category: "Technical",
  level: "Beginner",
  months: null,
};
export default function Editor() {
  const { user, save, logout, notify } = useAccount();
  const editing = user.profile.complete;
  const [profile, set] = useState(user.profile),
    [step, go] = useState(editing ? 0 : user.profile.step),
    [skill, change] = useState(blank);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const dirty = useRef(false);
  const blocker = useBlocker(() => dirty.current);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  function patch(data: Partial<Profile>) {
    dirty.current = true;
    set({ ...profile, ...data });
  }
  function move(i: number) {
    fail("");
    go(i);
    window.scrollTo(0, 0);
  }
  async function submit(draft: boolean) {
    if (skill.name.trim()) {
      go(2);
      fail("Add the skill or clear its name before continuing.");
      return;
    }
    const next = draft ? step : Math.min(5, step + 1);
    const updated = {
      ...profile,
      complete: editing || (step === 5 && !draft),
      step: editing ? 5 : next,
    };
    wait(true);
    fail("");
    try {
      if (!editing || draft || step === 5) {
        await save("/profile", updated, !editing && !draft);
        dirty.current = false;
      }
      if (!draft) move(next);
    } catch (e) {
      fail(
        e instanceof ApiError && e.status === 409
          ? "This skill already exists. Check for alternate names such as JS and JavaScript."
          : message(e),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <main className="wizard">
      <div className="row">
        {editing ? <Link to="/app">← Overview</Link> : <Brand />}
        {!editing && (
          <button onClick={() => logout().catch((e) => notify(message(e)))}>
            Log out
          </button>
        )}
      </div>
      <div className="panel">
        <div className="stephead">
          <small>
            {editing ? "MY PROFILE" : "ONBOARDING"} · STEP {step + 1} OF 6
          </small>
          <h1>{titles[step]}</h1>
          <p>
            {
              [
                "Introduce your current role and professional background.",
                "Record the qualifications behind your experience.",
                "Start with what you know. You can import résumé skills later.",
                "Which direction do you want to explore?",
                "Set a pace that fits your week.",
                "Check your details before saving.",
              ][step]
            }
          </p>
          <LinearProgress
            aria-label="Profile step progress"
            variant="determinate"
            value={((step + 1) * 100) / 6}
          />
        </div>
        <div className="steps">
          {titles.map((t, i) => (
            <button
              key={t}
              disabled={!editing && i > step}
              aria-current={step === i ? "step" : undefined}
              onClick={() => move(i)}
            >
              <span aria-hidden="true">{i < step ? "✓" : i + 1}</span>
              {t}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(false);
          }}
        >
          <fieldset disabled={busy}>
            {step < 5 && step !== 2 && (
              <>
                <p>Required fields are marked with *.</p>
                <div className="fields">
                  {groups[step].map(
                    ([key, title, required, choices, min, max]) => {
                      const attrs = {
                        "aria-label": title + (required ? " *" : ""),
                        value: profile[key] ?? "",
                        required,
                        onChange: (
                          e: React.ChangeEvent<
                            HTMLInputElement | HTMLSelectElement
                          >,
                        ) =>
                          patch({
                            [key]:
                              min === undefined
                                ? e.target.value
                                : e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                          }),
                      };
                      return (
                        <label key={key}>
                          {title}
                          {required ? " *" : ""}
                          {choices ? (
                            <select {...attrs}>
                              <option value="">Select…</option>
                              {choices.map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              {...attrs}
                              type={min === undefined ? "text" : "number"}
                              min={min}
                              max={max}
                              maxLength={120}
                              pattern={
                                required && min === undefined
                                  ? ".*\\S.*"
                                  : undefined
                              }
                            />
                          )}
                        </label>
                      );
                    },
                  )}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <p>Self-reported skills only. You can skip this step.</p>
                <div className="fields">
                  <label>
                    Skill name
                    <input
                      value={skill.name}
                      maxLength={120}
                      onChange={(e) => {
                        dirty.current = true;
                        change({ ...skill, name: e.target.value });
                      }}
                    />
                  </label>
                  <label>
                    Category
                    <select
                      value={skill.category}
                      onChange={(e) =>
                        change({ ...skill, category: e.target.value })
                      }
                    >
                      {[
                        "Technical",
                        "Design",
                        "Business",
                        "Communication",
                        "Other",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Proficiency
                    <select
                      value={skill.level}
                      onChange={(e) =>
                        change({ ...skill, level: e.target.value })
                      }
                    >
                      {["Beginner", "Intermediate", "Advanced", "Expert"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Months of experience
                    <input
                      type="number"
                      min={0}
                      max={960}
                      value={skill.months ?? ""}
                      onChange={(e) =>
                        change({
                          ...skill,
                          months: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                </div>
                <Button
                  disabled={!skill.name.trim() || profile.skills.length >= 50}
                  onClick={(e) => {
                    if (!e.currentTarget.closest("form")?.reportValidity())
                      return;
                    patch({ skills: [...profile.skills, skill] });
                    change(blank);
                    fail("");
                  }}
                >
                  + Add skill
                </Button>
                <div className="actions">
                  {profile.skills.map((s, i) => (
                    <Chip
                      key={i}
                      label={s.name + " · " + s.level}
                      onDelete={() =>
                        patch({
                          skills: profile.skills.filter((_, j) => j !== i),
                        })
                      }
                    />
                  ))}
                </div>
              </>
            )}
            {step === 5 &&
              groups.map((fields, i) => (
                <section key={i}>
                  <div className="row">
                    <h3>{titles[i]}</h3>
                    <button type="button" onClick={() => move(i)}>
                      Edit
                    </button>
                  </div>
                  {fields.map(([k, label]) => (
                    <p key={k}>
                      {label} · {profile[k] || (profile[k] === 0 ? "0" : "—")}
                    </p>
                  ))}
                  {i === 2 &&
                    (profile.skills
                      .map((s) =>
                        [
                          s.name,
                          s.category,
                          s.level,
                          s.months === null ? "" : s.months + " months",
                        ]
                          .filter(Boolean)
                          .join(" · "),
                      )
                      .join(", ") ||
                      "No skills yet")}
                </section>
              ))}
            {error && <p role="alert">{error}</p>}
            <div className="row controls">
              <Button disabled={!step} onClick={() => move(step - 1)}>
                Previous
              </Button>
              {step < 5 && (
                <Button
                  onClick={(e) => {
                    if (
                      !editing ||
                      e.currentTarget.closest("form")?.reportValidity()
                    )
                      void submit(true);
                  }}
                >
                  {editing ? "Save changes" : "Save draft"}
                </Button>
              )}
              <Button variant="contained" type="submit">
                {busy
                  ? "Saving…"
                  : step === 5
                    ? editing
                      ? "Save profile"
                      : "Complete onboarding"
                    : "Next"}
              </Button>
            </div>
          </fieldset>
        </form>
      </div>
      <Dialog open={blocker.state === "blocked"}>
        <DialogTitle>Discard unsaved changes?</DialogTitle>
        <DialogActions>
          <Button onClick={() => blocker.reset?.()}>Stay</Button>
          <Button onClick={() => blocker.proceed?.()}>Discard</Button>
        </DialogActions>
      </Dialog>
    </main>
  );
}

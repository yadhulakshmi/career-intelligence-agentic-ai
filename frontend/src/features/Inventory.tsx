import { useState } from "react";
import { Link } from "react-router";
import { Plus, Pencil, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";
import { useAccount, type Skill } from "../account";
import { failure } from "./library";
export default function Inventory() {
  const { user, save } = useAccount(),
    items = user.profile.skills;
  const [search, set] = useState(""),
    [category, filter] = useState(""),
    [index, edit] = useState(-1),
    [remove, del] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const skill = items[index];
  function close() {
    del(false);
    edit(-1);
    fail("");
  }
  async function commit(replacement?: Skill) {
    wait(true);
    try {
      const next = [...items];
      if (replacement) next[index] = replacement;
      else next.splice(index, 1);
      await save("/skills", next);
      close();
    } catch (e) {
      fail(failure(e));
    } finally {
      wait(false);
    }
  }
  const visible = items
    .map((s, i) => ({ s, i }))
    .filter(
      ({ s }) =>
        (!category || s.category === category) &&
        s.name.toLowerCase().includes(search.toLowerCase()),
    );
  return (
    <>
      <small>CAREER PROFILE</small>
      <h1>Skill Inventory</h1>
      <p>Manage your self-reported strengths. Imported skills start unrated.</p>
      <div className="ledger">
        {[
          ["Confirmed skills", items.length],
          ["From résumés", items.filter((x) => x.source).length],
          ["Self-rated", items.filter((x) => x.level !== "Unrated").length],
        ].map(([label, n]) => (
          <div key={label}>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="tools">
          <input
            aria-label="Search skills"
            placeholder="Search skills"
            value={search}
            onChange={(e) => set(e.target.value)}
          />
          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All categories</option>
            {[...new Set(items.map((s) => s.category))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            className="primary"
            disabled={items.length >= 50}
            onClick={() => edit(items.length)}
          >
            <Plus />
            Add skill
          </button>
        </div>
        {visible.length ? (
          visible.map(({ s, i }) => (
            <div className="skillrow" key={i}>
              <div>
                <b>{s.name}</b>
                <sub>
                  {s.category} · {s.source ? "Résumé import" : "Manual"}
                </sub>
              </div>
              <span className="rating">
                <span className="meter" aria-hidden="true">
                  {[1, 2, 3, 4].map((n) => (
                    <i
                      key={n}
                      className={
                        n <=
                        [
                          "Unrated",
                          "Beginner",
                          "Intermediate",
                          "Advanced",
                          "Expert",
                        ].indexOf(s.level)
                          ? "lit"
                          : ""
                      }
                    />
                  ))}
                </span>
                <span>
                  {s.level}
                  {s.months != null ? " · " + s.months + " mo" : ""}
                </span>
              </span>
              <button aria-label={"Edit " + s.name} onClick={() => edit(i)}>
                <Pencil />
              </button>
              <button
                aria-label={"Remove " + s.name}
                onClick={() => {
                  edit(i);
                  del(true);
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))
        ) : (
          <div className="empty">
            <h3>
              {items.length ? "No matching skills" : "Build your inventory"}
            </h3>
            <Link to="/app/resume">Review a résumé</Link>
          </div>
        )}
      </div>
      <Dialog open={index >= 0} onClose={() => !busy && close()}>
        <form
          key={index}
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            void commit(
              remove
                ? undefined
                : {
                    name: String(d.name),
                    category: String(d.category),
                    level: String(d.level),
                    months: d.months ? Number(d.months) : null,
                  },
            );
          }}
        >
          <DialogTitle>
            {remove
              ? "Remove " + skill?.name + "?"
              : skill
                ? "Edit skill"
                : "Add skill"}
          </DialogTitle>
          <DialogContent>
            {!remove && (
              <>
                <label>
                  Skill name
                  <input
                    name="name"
                    required
                    maxLength={120}
                    defaultValue={skill?.name}
                  />
                </label>
                <label>
                  Category
                  <input
                    name="category"
                    required
                    maxLength={120}
                    defaultValue={skill?.category ?? "Other"}
                  />
                </label>
                <label>
                  Proficiency
                  <select name="level" defaultValue={skill?.level ?? "Unrated"}>
                    {[
                      "Unrated",
                      "Beginner",
                      "Intermediate",
                      "Advanced",
                      "Expert",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Experience in months
                  <input
                    type="number"
                    name="months"
                    min={0}
                    max={960}
                    defaultValue={skill?.months ?? ""}
                  />
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button disabled={busy} type="submit">
              {remove ? "Remove" : "Save skill"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}

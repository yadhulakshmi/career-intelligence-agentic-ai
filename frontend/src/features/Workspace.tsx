import { useRecords } from "./records";
import Guide from "./Guide";
import { useEffect } from "react";
import { Dialog } from "@mui/material";
import Career, { Focus } from "./Career";
import { lazy, useState } from "react";
import { NavLink, Link, useLocation } from "react-router";
import {
  PanelLeft,
  LayoutGrid,
  UserRound,
  FileText,
  Layers,
  ScanLine,
  Compass,
  Briefcase,
  Map,
  MessagesSquare,
  Flag,
  ChartNoAxesCombined,
  Settings,
  SunMoon,
  Search,
} from "lucide-react";
import {
  Button,
  Menu,
  MenuItem,
  Drawer,
  Tooltip,
  Breadcrumbs,
  LinearProgress,
  IconButton,
} from "@mui/material";
import { useAccount, type Theme } from "../account";
import { Password } from "./Auth";
import { Brand } from "../Brand";
import { message } from "../api/client";
import { useLibrary } from "./library";
const Resume = lazy(() => import("./Resume"));
const Inventory = lazy(() => import("./Inventory"));
const Editor = lazy(() => import("./Editor"));
const Finish = lazy(() => import("./Finish"));
const destinations = [
  "learning",
  "roadmap",
  "exams",
  "interviews",
  "personal-library",
  "documents",
  "simulate",
  "discover",
  "applications",
  "tasks",
  "approvals",
  "goals",
  "progress",
  "command",
  "digital-twin",
];
const pages = [
  ["", "Overview", LayoutGrid, ""],
  ["profile", "My Profile", UserRound, ""],
  ["resume", "Resume Intelligence", FileText, ""],
  ["skills", "Skill Inventory", Layers, ""],
  ["recommendations", "Career Recommendations", Compass, ""],
  ["jobs", "Job Intelligence", Briefcase, ""],
  ["gaps", "Skill Gap Analysis", ScanLine, ""],
  ["transparency", "AI Transparency", Map, ""],
  ["graph", "Knowledge Graph", Map, ""],
  ["assistant", "AI Career Assistant", MessagesSquare, ""],
  ["agents", "AI Agent Workspace", Compass, ""],
  ["command", "Agent Command Center", Compass, ""],
  ["digital-twin", "Career Digital Twin", Map, ""],
  ["learning", "Learning Studio", Layers, ""],
  ["roadmap", "Learning Roadmap", Map, ""],
  ["exams", "Exam Center", ScanLine, ""],
  ["interviews", "Interview Studio", MessagesSquare, ""],
  ["personal-library", "Personal Library", Layers, ""],
  ["documents", "Document Studio", FileText, ""],
  ["simulate", "Career Simulator", Compass, ""],
  ["discover", "Job Discovery", Search, ""],
  ["applications", "Applications", Briefcase, ""],
  ["tasks", "Task Center", Flag, ""],
  ["approvals", "Approval Center", Flag, ""],
  ["goals", "Goals and Milestones", Flag, ""],
  ["progress", "Progress Analytics", ChartNoAxesCombined, ""],
  ["settings", "Settings", Settings, ""],
] as const;
function Overview() {
  const {
    user: { profile: p },
  } = useAccount();
  const { items, query: activity } = useRecords();
  const attempts = items.filter((r) => r.kind === "exam" && r.data.finished);
  const applications = items.filter((r) => r.kind === "application");
  const goals = items.filter((r) => r.kind === "goal");
  const fields = [
    p.name,
    p.status,
    p.level,
    p.qualification,
    p.skills.length,
    p.target,
    p.industry,
    p.arrangement,
    p.hours,
    p.format,
    p.timeline,
    p.priorities,
  ];
  const count = fields.filter(Boolean).length;
  const { query } = useLibrary();
  const categories = Array.from(new Set(p.skills.map((x) => x.category)));
  const total = query.data?.reduce((n, d) => n + d.extracted, 0) ?? 0;
  const confirmed = query.data?.reduce((n, d) => n + d.confirmed, 0) ?? 0;
  const bands = ["Beginner", "Intermediate", "Advanced", "Expert", "Unrated"];
  return (
    <div className="overview">
      <div className="row intro">
        <div>
          <small>PERSONAL OVERVIEW</small>
          <h1>Welcome, {p.name}</h1>
          <p>
            {p.role || p.status} · {p.location || p.arrangement}
          </p>
        </div>
        <Link className="secondary" to="/app/profile">
          Edit my profile
        </Link>
      </div>
      <div className="destination">
        <div>
          <small>
            <Flag /> TARGET ROLE
          </small>
          <h2>{p.target}</h2>
          <p>{p.objective || p.industry || p.arrangement}</p>
          <Link to="/app/profile">Review career goals →</Link>
        </div>
        <div
          className="ring"
          style={{
            background:
              "conic-gradient(#bce8d5 " +
              (count * 100) / 12 +
              "%, #ffffff26 0)",
          }}
        >
          <div>
            <strong>{count}/12</strong>Profile fields
          </div>
        </div>
      </div>
      <details className="definition">
        <summary>Profile completion · Onboarding complete</summary>
        <p>
          Name, status, experience level, education, skills, target role,
          industry, arrangement, weekly hours, format, timeline and priorities.
          This measures profile detail only.
        </p>
      </details>
      <div className="pulse" aria-label="Workspace activity">
        {activity.isPending ? (
          <LinearProgress />
        ) : activity.isError ? (
          <button onClick={() => void activity.refetch()}>
            Retry activity
          </button>
        ) : (
          <>
            <Link to="/app/exams">
              <small>Completed assessments</small>
              <strong>{attempts.length}</strong>
              <span>
                {attempts.length
                  ? "Latest score " + attempts[0].data.score + "%"
                  : "Start a practice session"}
              </span>
            </Link>
            <Link to="/app/applications">
              <small>Tracked applications</small>
              <strong>{applications.length}</strong>
              <span>
                {applications.length
                  ? applications[0].data.stage + " · Latest update"
                  : "Prepare an application"}
              </span>
            </Link>
            <Link to="/app/goals">
              <small>Milestones reached</small>
              <strong>
                {goals.filter((g) => g.data.stage === "Done").length}/
                {goals.length}
              </strong>
              <span>{goals.length ? "View goals" : "Set a milestone"}</span>
            </Link>
            <Link to="/app/personal-library">
              <small>Study notes</small>
              <strong>{items.filter((r) => r.kind === "lesson").length}</strong>
              <span>Open personal library</span>
            </Link>
          </>
        )}
      </div>
      <Focus />
      <div className="desklinks">
        <Link to="/app/assistant">Ask a career question ↗</Link>
        <Link to="/app/graph">Trace prerequisites ↗</Link>
        <Link to="/app/agents">Inspect recent runs ↗</Link>
        <Link to="/app/learning">Study a topic ↗</Link>
        <Link to="/app/exams">Test knowledge ↗</Link>
        <Link to="/app/progress">View activity ↗</Link>
      </div>
      <div className="dashgrid">
        <div className="panel">
          <div className="row">
            <h3>
              <Layers /> Skill mix
            </h3>
            <Link to="/app/skills">Manage →</Link>
          </div>
          {p.skills.length ? (
            <>
              <div className="distribution">
                {categories.map((c, i) => (
                  <span
                    key={c}
                    style={{
                      flex: p.skills.filter((s) => s.category === c).length,
                      background: "hsl(" + ((162 - i * 23) % 360) + " 42% 49%)",
                    }}
                  />
                ))}
              </div>
              <div className="actions">
                {categories.map((c, i) => (
                  <span className="legend" key={c}>
                    <i
                      style={{
                        background:
                          "hsl(" + ((162 - i * 23) % 360) + " 42% 49%)",
                      }}
                    />
                    {c} · {p.skills.filter((s) => s.category === c).length}
                  </span>
                ))}
              </div>
              <h3>Self-reported proficiency</h3>
              {bands.map((b) => {
                const n = p.skills.filter((s) => s.level === b).length;
                return (
                  <div className="bar" key={b}>
                    {b}
                    <LinearProgress
                      variant="determinate"
                      value={(100 * n) / p.skills.length}
                    />
                    <b>{n}</b>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="empty">
              <Layers />
              <p>Start with a tool or a topic you know.</p>
              <Link to="/app/skills">Add your first skill</Link>
            </div>
          )}
        </div>
        <div>
          <div className="panel">
            <h3>
              <FileText /> Resume Intelligence
            </h3>
            {query.isPending ? (
              <LinearProgress />
            ) : query.isError ? (
              <button onClick={() => query.refetch()}>
                Retry document history
              </button>
            ) : query.data.length ? (
              <p>
                {query.data.length} processed · {total} skill findings ·{" "}
                {confirmed} confirmed
              </p>
            ) : (
              <p>Find skill evidence in a résumé, then decide what to keep.</p>
            )}
            <Link to="/app/resume">
              {total > confirmed
                ? "Review extracted skills"
                : query.data?.length
                  ? "Open library"
                  : "Analyze a résumé"}{" "}
              →
            </Link>
          </div>
          <div className="panel">
            <h3>
              <Map /> Learning focus
            </h3>
            <p>
              {p.hours} hours / week · {p.format} · {p.timeline}
            </p>
            <b>{p.priorities}</b>
            <sub>
              <Link to="/app/roadmap">Plan the week →</Link>
            </sub>
          </div>
        </div>
      </div>
    </div>
  );
}
function Preferences() {
  const { user, save, password, logout, notify } = useAccount();
  const [busy, set] = useState(false);
  async function run(fn: () => Promise<void>) {
    set(true);
    try {
      await fn();
    } catch (e) {
      notify(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <div className="settings-grid">
      <section className="panel">
        <small>
          <SunMoon /> APPEARANCE
        </small>
        <div className="swatches" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <label>
          Theme
          <select
            aria-label="Theme"
            disabled={busy}
            value={user.preferences.theme}
            onChange={(e) =>
              void run(() => save("/preferences", { theme: e.target.value }))
            }
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <p>Your selection follows your account across devices.</p>
        <details>
          <summary>Privacy and AI consent</summary>
          <p>
            Choose personal sources and external generation for each request.
            Manage saved memory and indexed documents separately from
            conversation history.
          </p>
          <Link to="/app/personal-library">Manage personal sources ↗</Link>
        </details>
      </section>
      <section className="panel">
        <small>ACCOUNT SECURITY</small>
        <h3>Change password</h3>
        <p>
          Use a new passphrase of 12–128 characters. This signs you out on every
          device.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            void run(() => password(values));
          }}
        >
          <Password label="Current password" name="current" />
          <Password
            label="New password"
            name="replacement"
            auto="new-password"
          />
          <Button disabled={busy} variant="contained" type="submit">
            Change password
          </Button>
          <Button disabled={busy} onClick={() => void run(logout)}>
            Log out
          </Button>
        </form>
      </section>
    </div>
  );
}
export default function Workspace() {
  const { user, save, notify, logout } = useAccount();
  const [open, show] = useState(false),
    [mini, collapse] = useState(false),
    [anchor, menu] = useState<HTMLElement | null>(null),
    [query, filter] = useState("");
  const [palette, display] = useState(false),
    [searchTerm, find] = useState("");
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        display(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const slug = useLocation().pathname.split("/")[2] || "";
  const page = pages.find(([s]) => s === slug);
  const upcoming = page?.[3];
  const Icon = page?.[2] ?? Compass;
  const next: Theme = user.preferences.theme === "dark" ? "light" : "dark";
  const groups = [
    ["Workspace", ["", "profile"]],
    [
      "Career intelligence",
      [
        "resume",
        "skills",
        "recommendations",
        "gaps",
        "simulate",
        "digital-twin",
      ],
    ],
    ["Knowledge", ["assistant", "personal-library", "graph", "transparency"]],
    ["Learning", ["learning", "roadmap", "exams", "interviews"]],
    ["Opportunities", ["discover", "jobs", "documents", "applications"]],
    ["Automation", ["agents", "command", "tasks", "approvals"]],
    ["Progress", ["goals", "progress"]],
    ["Account", ["settings"]],
  ] as const;
  function sidebar(compact = false) {
    return (
      <aside>
        <Brand />
        {!compact && (
          <label className="search">
            <Search />
            <input
              aria-label="Search pages"
              placeholder="Find a page"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
        )}
        <nav>
          {groups.map(([title, slugs]) => {
            const matches = pages.filter(
              ([slug, name]) =>
                slugs.some((item) => item === slug) &&
                (compact || name.toLowerCase().includes(query.toLowerCase())),
            );
            return (
              matches.length > 0 && (
                <div key={title}>
                  {!compact && <small>{title}</small>}
                  {matches.map(([s, n, I]) => (
                    <Tooltip key={s} title={compact ? n : ""} placement="right">
                      <NavLink
                        aria-label={n}
                        end
                        to={s ? "/app/" + s : "/app"}
                        onClick={() => show(false)}
                      >
                        <I />
                        {!compact && n}
                      </NavLink>
                    </Tooltip>
                  ))}
                </div>
              )
            );
          })}
        </nav>
      </aside>
    );
  }
  return (
    <div className={"workspace " + (mini ? "mini" : "")}>
      <div className="rail">{sidebar(mini)}</div>
      <Drawer open={open} onClose={() => show(false)}>
        {sidebar()}
      </Drawer>
      <div className="content">
        <header className="row">
          <div className="actions">
            <IconButton
              aria-label="Toggle navigation"
              onClick={() =>
                window.matchMedia("(max-width: 900px)").matches
                  ? show(true)
                  : collapse(!mini)
              }
            >
              <PanelLeft />
            </IconButton>
            <Breadcrumbs>
              <Link to="/app">Workspace</Link>
              <span>{page?.[1]}</span>
            </Breadcrumbs>
          </div>
          <div className="actions">
            <Tooltip title={"Use " + next + " theme"}>
              <IconButton
                aria-label="Switch theme"
                onClick={() =>
                  save("/preferences", { theme: next }).catch((e) =>
                    notify(message(e)),
                  )
                }
              >
                <SunMoon />
              </IconButton>
            </Tooltip>
            <button
              className="avatar"
              aria-label="Account menu"
              onClick={(e) => menu(e.currentTarget)}
            >
              {user.profile.name
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word[0])
                .join("")
                .toUpperCase()}
            </button>
          </div>
          <Menu
            anchorEl={anchor}
            open={!!anchor}
            onClose={() => menu(null)}
            onClick={() => menu(null)}
          >
            <MenuItem component={Link} to="/app/profile">
              My Profile
            </MenuItem>
            <MenuItem component={Link} to="/app/settings">
              Settings
            </MenuItem>
            <MenuItem onClick={() => logout().catch((e) => notify(message(e)))}>
              Log out
            </MenuItem>
          </Menu>
          <button className="shortcut" onClick={() => display(true)}>
            Ctrl K
          </button>
          <Dialog open={palette} onClose={() => display(false)}>
            <div className="palette">
              <input
                autoFocus
                aria-label="Jump to page"
                placeholder="Search workspace…"
                value={searchTerm}
                onChange={(e) => find(e.target.value)}
              />
              {pages
                .filter(([, name]) =>
                  name.toLowerCase().includes(searchTerm.toLowerCase()),
                )
                .map(([path, name]) => (
                  <Link
                    key={path}
                    onClick={() => display(false)}
                    to={"/app/" + path}
                  >
                    {name} ↗
                  </Link>
                ))}
            </div>
          </Dialog>
        </header>
        <main className={"page-" + (slug || "overview")}>
          {destinations.includes(slug) ? (
            <Finish key={slug} title={page?.[1] || ""} slug={slug} />
          ) : ["assistant", "agents", "graph"].includes(slug) ? (
            <Guide key={slug} slug={slug} />
          ) : page &&
            slug &&
            !upcoming &&
            !["resume", "skills", "profile", "settings"].includes(slug) ? (
            <Career slug={slug} title={page[1]} />
          ) : slug === "resume" ? (
            <Resume />
          ) : slug === "skills" ? (
            <Inventory />
          ) : slug === "profile" ? (
            <Editor />
          ) : slug === "settings" ? (
            <>
              <small>ACCOUNT CENTER</small>
              <h1>Settings</h1>
              <p>Manage your appearance and sign-in security.</p>
              <Preferences />
            </>
          ) : !slug ? (
            <Overview />
          ) : (
            <div className="panel center">
              <Icon />
              <small>{page ? "UPCOMING FEATURE" : "PAGE NOT FOUND"}</small>
              <h1>{page?.[1] ?? "Page unavailable"}</h1>
              <p>{upcoming}</p>
              <Link to="/app">Back to overview</Link>
            </div>
          )}
          {page &&
            slug &&
            !upcoming &&
            !["agents", "assistant", "graph"].includes(slug) && (
              <details className="contextbar">
                <summary>
                  Research tools · {user.profile.skills.length} inventory skills
                </summary>
                <p>
                  {user.profile.target || "Choose a target in your profile"} ·{" "}
                  {user.profile.skills.filter((s) => s.source).length} imported
                  ·{" "}
                  {
                    user.profile.skills.filter((s) => s.level === "Unrated")
                      .length
                  }{" "}
                  awaiting a rating
                </p>
                <div className="actions">
                  <Link to="/app/graph">Explore role pathways ↗</Link>
                  <Link to="/app/assistant">Search study notes ↗</Link>
                  <Link to="/app/transparency">Review model limits ↗</Link>
                </div>
              </details>
            )}
        </main>
      </div>
    </div>
  );
}

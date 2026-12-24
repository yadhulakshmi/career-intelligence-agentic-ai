import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { RouterProvider, createMemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Portal from "./Portal";
const account = {
  email: "sample@example.com",
  profile: { name: "Sample", skills: [], step: 0, complete: true },
  preferences: { theme: "light" },
  expires: Date.now() / 1000 + 500,
  csrf: "sample",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount(
  path: string,
  data: unknown,
  write?: (url: string, opts: RequestInit) => Response,
) {
  const fetcher = vi.fn(async (url: string, opts: RequestInit) =>
    url.endsWith("/resumes")
      ? Response.json([])
      : url.endsWith("/session")
        ? Response.json(data)
        : (write?.(url, opts) ?? new Response(null, { status: 401 })),
  );
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("scrollTo", vi.fn());
  const router = createMemoryRouter([{ path: "*", Component: Portal }], {
    initialEntries: [path],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return fetcher;
}
it.each(["/register", "/login"])(
  "validates %s before sending credentials",
  async (path) => {
    const f = mount(path, null);
    fireEvent.click(
      await screen.findByRole(
        "button",
        { name: path === "/register" ? "Create account" : "Log in" },
        { timeout: 4000 },
      ),
    );
    await screen.findByText("Enter a valid email.");
    await screen.findByText("Use 12–128 characters.");
    expect(f).toHaveBeenCalledTimes(1);
  },
);
it("protects routes during restoration", async () => {
  mount("/app", null);
  expect(screen.getByLabelText("Loading workspace")).toBeTruthy();
  await screen.findByText("Welcome back");
  expect(screen.queryByText("Edit my profile")).toBeNull();
});
it("restores profile, shows empty state and clears unauthorized sessions", async () => {
  mount("/app", account);
  await screen.findByText("Welcome, Sample");
  await screen.findByText("Add your first skill");
  fireEvent.click(screen.getByLabelText("Switch theme"));
  await screen.findByText("Welcome back");
});
it("persists theme and logs out", async () => {
  const user = structuredClone(account);
  mount("/app/settings", user, (url, opts) => {
    if (url.endsWith("/preferences"))
      user.preferences = JSON.parse(String(opts.body));
    return new Response(null, { status: 204 });
  });
  fireEvent.change(await screen.findByLabelText("Theme"), {
    target: { value: "dark" },
  });
  await waitFor(() =>
    expect(document.querySelector(".portal.dark")).toBeTruthy(),
  );
  fireEvent.click(screen.getByText("Log out"));
  await screen.findByText("Welcome back");
});
it("validates required fields and saves the next onboarding step", async () => {
  const user = {
    ...account,
    profile: {
      ...account.profile,
      complete: false,
      name: "",
      location: "",
      role: "",
      level: "",
      status: "",
    },
  };
  const f = mount("/onboarding", user, (_, opts) => {
    user.profile = JSON.parse(String(opts.body));
    return Response.json(user.profile);
  });
  const next = await screen.findByText("Next");
  fireEvent.click(next);
  expect(f).toHaveBeenCalledTimes(1);
  for (const [name, value] of [
    ["Display name *", "Demo"],
    ["Professional status *", "Student"],
    ["Experience level *", "Junior"],
  ])
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fireEvent.click(next);
  await screen.findByLabelText("Highest qualification *");
  expect(user.profile.step).toBe(1);
  expect(user.profile.name).toBe("Demo");
});
it("saves edits to an existing profile and refreshes account data", async () => {
  const u = structuredClone(account);
  const f = mount("/app/profile", u, (_, opts) => {
    u.profile = JSON.parse(String(opts.body));
    return Response.json(u.profile);
  });
  const input = await screen.findByLabelText("Display name *");
  for (const [name, value] of [
    ["Professional status *", "Student"],
    ["Experience level *", "Junior"],
  ])
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fireEvent.change(input, { target: { value: "Updated" } });
  fireEvent.click(screen.getByText("Save changes"));
  await screen.findByText("Changes saved");
  expect(u.profile.name).toBe("Updated");
  expect(
    f.mock.calls.some(
      ([url, opts]) => url.endsWith("/profile") && opts.method === "PUT",
    ),
  ).toBe(true);
});
it("displays unavailable modules without invented results", async () => {
  mount("/app/unavailable", account);
  await screen.findByText("PAGE NOT FOUND");
});

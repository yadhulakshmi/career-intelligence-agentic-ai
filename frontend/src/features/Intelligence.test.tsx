import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { it, expect, afterEach, vi } from "vitest";
import { Context, type Session } from "../account";
import Resume from "./Resume";
import Inventory from "./Inventory";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount(component: React.ReactNode) {
  const save = vi.fn().mockResolvedValue(undefined);
  const session = {
    user: {
      email: "test@example.com",
      csrf: "sample",
      profile: { skills: [] },
    },
    save,
    notify: vi.fn(),
  } as unknown as Session;
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <Context.Provider value={session}>{component}</Context.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return save;
}
it("validates the upload then shows evidence before importing", async () => {
  const result = {
    id: "sample",
    format: "docx",
    pages: 1,
    method: "XML",
    sections: ["Skills"],
    warnings: [],
    lines: [{ text: "JS", section: "Skills", page: 1 }],
    findings: [
      { kind: "Skill", value: "JavaScript", line: 0, decision: "pending" },
    ],
  };
  const fetcher = vi.fn(async (_url: string, opts: RequestInit) =>
    Response.json(opts.method === "GET" ? [] : result),
  );
  vi.stubGlobal("fetch", fetcher);
  mount(<Resume />);
  const upload = screen.getByLabelText("Choose file");
  fireEvent.change(upload, {
    target: { files: [new File(["x"], "sample.exe")] },
  });
  expect(screen.getByRole("alert")).toBeTruthy();
  fireEvent.change(upload, {
    target: { files: [new File(["content"], "sample.docx")] },
  });
  fireEvent.click(await screen.findByText("JavaScript"));
  expect(screen.getByText("JS", { selector: "blockquote" })).toBeTruthy();
  expect(fetcher.mock.calls.some(([, opts]) => opts.method === "PUT")).toBe(
    false,
  );
  fireEvent.click(screen.getByText("Confirm & import"));
  expect(
    fetcher.mock.calls.some(
      ([url, opts]) => url.endsWith("/review") && opts.method === "PUT",
    ),
  ).toBe(true);
});
it("keeps experience and rating unset when a skill is added", async () => {
  const save = mount(<Inventory />);
  fireEvent.click(screen.getByText("Add skill"));
  fireEvent.change(await screen.findByLabelText("Skill name"), {
    target: { value: "JS" },
  });
  fireEvent.click(screen.getByText("Save skill"));
  expect(save).toHaveBeenCalledWith("/skills", [
    expect.objectContaining({ name: "JS", level: "Unrated", months: null }),
  ]);
});

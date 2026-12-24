import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, it, vi, expect } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Home } from "./Home";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Home />
    </QueryClientProvider>,
  );
}
it("checks health and retries a failed request", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", request);
  mount();
  expect(screen.getByText("Checking API…")).toBeTruthy();
  await screen.findByText("API unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  await screen.findByText("API connected");
  expect(request.mock.calls[0][0]).toMatch(/\/health$/);
});
it("rejects malformed responses", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
  mount();
  await screen.findByText("API unavailable");
});

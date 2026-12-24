import { afterEach, expect, it, vi } from "vitest";
import { streamReply } from "./client";

afterEach(() => vi.unstubAllGlobals());
function mockStream(lines: string[]) {
  const encoder = new TextEncoder();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              for (const line of lines)
                controller.enqueue(encoder.encode(line));
              controller.close();
            },
          }),
          { headers: { "content-type": "application/x-ndjson" } },
        ),
    ),
  );
}
it("delivers provisional data across transport boundaries and requires completion", async () => {
  mockStream(['{"pre', 'view":"Draft"}\n{"done":true}\n']);
  const preview = vi.fn();
  await streamReply(
    "/chats/test/stream",
    {},
    "fictional",
    new AbortController().signal,
    preview,
  );
  expect(preview).toHaveBeenCalledExactlyOnceWith("Draft");
  mockStream(['{"preview":"Draft"}\n']);
  await expect(
    streamReply(
      "/chats/test/stream",
      {},
      "fictional",
      new AbortController().signal,
      preview,
    ),
  ).rejects.toThrow("Incomplete response");
});
it("propagates cancellation and explicit server failure", async () => {
  const stop = new AbortController();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, init) => {
      if (init.signal.aborted) throw init.signal.reason;
      throw new Error("Expected cancellation");
    }),
  );
  stop.abort();
  await expect(
    streamReply("/chats/test/stream", {}, "fictional", stop.signal, vi.fn()),
  ).rejects.toHaveProperty("name", "AbortError");
  mockStream(['{"error":503}\n']);
  await expect(
    streamReply(
      "/chats/test/stream",
      {},
      "fictional",
      new AbortController().signal,
      vi.fn(),
    ),
  ).rejects.toHaveProperty("status", 503);
});

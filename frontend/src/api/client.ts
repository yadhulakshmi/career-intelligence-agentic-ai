import type { ZodType } from "zod";
const base = (
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8001/api/v1"
).replace(/\/$/, "");
export class ApiError extends Error {
  status: number;
  constructor(status: number) {
    super(
      (
        {
          401: "Check your email and password.",
          403: "This action was blocked. Refresh and try again.",
          409: "This email is already registered.",
          413: "Document exceeds the upload limit.",
          415: "Choose a PDF, DOCX, PNG or JPEG.",
          504: "Analysis timed out. Try a smaller document.",
          422: "Check the entered values and try again.",
          429: "Too many attempts. Try again in five minutes.",
        } as Record<number, string>
      )[status] ?? "Service unavailable. Try again.",
    );
    this.status = status;
  }
}
export function request<T>(
  path: string,
  method?: string,
  data?: unknown,
  csrf?: string,
  signal?: AbortSignal,
): Promise<T>;
export async function request(
  path: string,
  method = "GET",
  data?: unknown,
  csrf?: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(
    path.startsWith("/resumes")
      ? 95000
      : path.startsWith("/chats") ||
          path.startsWith("/automation/agents") ||
          /\/studio\/[^/]+\/run\?/.test(path) ||
          ["/studio/lessons/generate", "/studio/exams"].includes(path)
        ? 55000
        : 12000,
  );
  const r = await fetch(base + path, {
    method,
    credentials: "include",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      ...(data
        ? {
            "Content-Type":
              data instanceof Blob
                ? "application/octet-stream"
                : "application/json",
          }
        : {}),
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
    },
    body: data instanceof Blob ? data : JSON.stringify(data),
  });
  if (!r.ok) throw new ApiError(r.status);
  return r.status === 204 ? undefined : await r.json();
}
export async function get<T>(
  path: string,
  schema: ZodType<T>,
  signal: AbortSignal,
) {
  return schema.parse(await request(path, "GET", undefined, undefined, signal));
}
export function message(e: unknown) {
  return e instanceof ApiError ? e.message : "Connection failed. Please retry.";
}

export async function streamReply(
  path: string,
  data: unknown,
  csrf: string,
  signal: AbortSignal,
  onPreview: (text: string) => void,
) {
  const response = await fetch(base + path, {
    method: "POST",
    credentials: "include",
    signal: AbortSignal.any([signal, AbortSignal.timeout(55000)]),
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new ApiError(response.status);
  if (
    !response.body ||
    !response.headers.get("content-type")?.includes("application/x-ndjson")
  )
    throw new Error("Incomplete response");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Incomplete response");
      pending += value;
      if (pending.length > 32000) throw new Error("Invalid response");
      let newline = pending.indexOf("\n");
      while (newline >= 0) {
        const event = JSON.parse(pending.slice(0, newline));
        pending = pending.slice(newline + 1);
        if (event.done === true) return;
        if (Number.isInteger(event.error)) throw new ApiError(event.error);
        if (typeof event.preview !== "string")
          throw new Error("Invalid response");
        onPreview(event.preview);
        newline = pending.indexOf("\n");
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function downloadDocx(id: string, title: string) {
  return downloadFile("/studio/" + encodeURIComponent(id) + "/docx", title);
}

export async function downloadFile(path: string, title: string) {
  const response = await fetch(base + path, {
    credentials: "include",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new ApiError(response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download =
    (title
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "career-document") + ".docx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function uploadBytes(path: string, file: File, csrf: string) {
  const reply = await fetch(base + path, {
    method: "POST",
    body: file,
    credentials: "include",
    signal: AbortSignal.timeout(70000),
    headers: {
      "Content-Type": "application/octet-stream",
      "X-CSRF-Token": csrf,
    },
  });
  if (!reply.ok) throw new ApiError(reply.status);
  return reply.json();
}

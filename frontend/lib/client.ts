export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function api<T>(route: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (route === "projects") {
    const token = localStorage.getItem("hw-token") || crypto.randomUUID();
    localStorage.setItem("hw-token", token);
    headers.Authorization = "Bearer " + token;
  }
  const res = await fetch("/api/" + route, {
    method: body ? "POST" : "GET",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(
      route === "analyze-transcript" ? 120000 : 90000,
    ),
  }).catch((error: unknown) => {
    throw Error(
      error instanceof DOMException && error.name === "TimeoutError"
        ? "The studio server took too long. Retry or use a shorter recording."
        : "Cannot reach the studio server. Check your connection and retry.",
    );
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).error ||
        "Service unavailable. Please retry.",
    );
  return res.json();
}

type LogLevel = "info" | "warn" | "error";

export function logApi(level: LogLevel, event: string, meta: Record<string, unknown>) {
  const safeMeta: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value == null) continue;
    if (typeof value === "string" && value.length > 500) {
      safeMeta[key] = `${value.slice(0, 500)}...[truncated]`;
      continue;
    }
    safeMeta[key] = value;
  }

  const payload = JSON.stringify({
    level,
    event,
    ts: new Date().toISOString(),
    ...safeMeta,
  });

  if (level === "error") {
    console.error(payload);
    return;
  }
  if (level === "warn") {
    console.warn(payload);
    return;
  }
  console.log(payload);
}

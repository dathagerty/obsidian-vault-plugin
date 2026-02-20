const MODEL_NAMES: Record<string, string> = {
  "claude-opus-4-6": "Claude Opus 4.6",
  "claude-sonnet-4-6": "Claude Sonnet 4.6",
  "claude-haiku-4-5-20251001": "Claude Haiku 4.5",
  "claude-opus-4-20250514": "Claude Opus 4",
  "claude-sonnet-4-20250514": "Claude Sonnet 4",
  "claude-3-5-sonnet-20241022": "Claude 3.5 Sonnet",
  "claude-3-5-haiku-20241022": "Claude 3.5 Haiku",
  "claude-3-opus-20240229": "Claude 3 Opus",
  "claude-3-sonnet-20240229": "Claude 3 Sonnet",
  "claude-3-haiku-20240307": "Claude 3 Haiku",
};

export function friendlyModelName(modelId?: string): string {
  if (!modelId) return "Claude";

  const exact = MODEL_NAMES[modelId];
  if (exact) return exact;

  // Best-effort parse: "claude-opus-4-6" → "Claude Opus 4.6"
  const parts = modelId.split("-");
  if (parts[0]?.toLowerCase() === "claude" && parts.length >= 2) {
    const family = parts[1];
    const rest = parts.slice(2).join(".");
    const name = `Claude ${capitalize(family)}${rest ? " " + rest : ""}`;
    return name;
  }

  return "Claude";
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

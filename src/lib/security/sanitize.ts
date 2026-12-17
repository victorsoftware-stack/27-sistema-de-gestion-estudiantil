export function sanitizeText(input: string, maxLength = 2000): string {
  const withoutTags = input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .trim();

  return withoutTags.slice(0, maxLength);
}

export function sanitizeOptionalText(
  input: string | undefined | null,
  maxLength = 500
): string {
  if (!input) return "";
  return sanitizeText(input, maxLength);
}

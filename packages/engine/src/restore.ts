import { PLACEHOLDER_REGEX } from "./placeholder-pattern.js";

export function restore(text: string, mapping: Record<string, string>): string {
  return text.replace(
    PLACEHOLDER_REGEX,
    (placeholder) => mapping[placeholder] ?? placeholder,
  );
}

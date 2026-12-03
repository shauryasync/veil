import type { Detection, Detector } from "../types.js";

const EMAIL_REGEX =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![A-Za-z])/g;

export const emailDetector: Detector = {
  name: "email",
  detect(text: string): Detection[] {
    const detections: Detection[] = [];
    const matches = text.matchAll(EMAIL_REGEX);

    for (const match of matches) {
      const value = match[0];

      detections.push({
        type: "EMAIL",
        start: match.index,
        end: match.index + value.length,
        value: value,
        confidence: 1.0,
      });
    }
    return detections;
  },
};

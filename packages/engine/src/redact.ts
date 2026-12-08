import type { Detection, Detector, RedactResult } from "./types.js";
import { SessionMapping } from "./mapping.js";
import { defaultDetectors } from "./default-detectors.js";
import { PLACEHOLDER_REGEX } from "./placeholder-pattern.js";

type Candidate = {
  detection: Detection;
  originalOrder: number;
};

type OverlapGroup = {
  start: number;
  end: number;
  candidates: Candidate[];
};

export function findDetections(
  text: string,
  detectors: readonly Detector[] = defaultDetectors,
): Detection[] {
  const detections: Detection[] = [];

  function findLiteralPlaceholders(text: string): Detection[] {
    const detections: Detection[] = [];

    for (const match of text.matchAll(PLACEHOLDER_REGEX)) {
      const value = match[0];

      detections.push({
        type: "LITERAL",
        start: match.index,
        end: match.index + value.length,
        value: value,
        confidence: 1.0,
      });
    }

    return detections;
  }
  detections.push(...findLiteralPlaceholders(text));

  for (const detector of detectors) {
    detections.push(...detector.detect(text));
  }

  const candidates: Candidate[] = detections.map(
    (detection, originalOrder) => ({
      detection,
      originalOrder,
    }),
  );

  const comparePriority = (a: Candidate, b: Candidate): number => {
    const isLiteralA = a.detection.type === "LITERAL" ? 1 : 0;
    const isLiteralB = b.detection.type === "LITERAL" ? 1 : 0;
    if (isLiteralA !== isLiteralB) return isLiteralB - isLiteralA;
    const lenA = a.detection.end - a.detection.start;
    const lenB = b.detection.end - b.detection.start;

    if (lenB !== lenA) return lenB - lenA;
    if (a.detection.start !== b.detection.start)
      return a.detection.start - b.detection.start;
    return a.originalOrder - b.originalOrder;
  };

  const candidatesByPosition = [...candidates].sort(
    (a, b) =>
      a.detection.start - b.detection.start ||
      a.detection.end - b.detection.end ||
      a.originalOrder - b.originalOrder,
  );

  const overlapGroups: OverlapGroup[] = [];
  for (const candidate of candidatesByPosition) {
    const { start, end } = candidate.detection;
    const currentGroup = overlapGroups[overlapGroups.length - 1];

    if (currentGroup === undefined || start >= currentGroup.end) {
      overlapGroups.push({ start, end, candidates: [candidate] });
    } else {
      currentGroup.end = Math.max(currentGroup.end, end);
      currentGroup.candidates.push(candidate);
    }
  }

  const selectedCandidates = overlapGroups.map((group): Candidate => {
    const winner = [...group.candidates].sort(comparePriority)[0];
    if (winner === undefined) {
      throw new Error("Overlap group must contain at least one detection");
    }

    return {
      originalOrder: winner.originalOrder,
      detection: {
        ...winner.detection,
        start: group.start,
        end: group.end,
        value: text.slice(group.start, group.end),
      },
    };
  });

  const selectedInTextOrder = [...selectedCandidates].sort(
    (a, b) =>
      a.detection.start - b.detection.start ||
      a.originalOrder - b.originalOrder,
  );

  return selectedInTextOrder.map(({ detection }) => detection);
}

export function applyDetections(
  text: string,
  selected: readonly Detection[],
  sessionMapping: SessionMapping,
): string {
  const replacements = selected
    .map((detection) => ({
      detection,
      placeholder: sessionMapping.getOrCreatePlaceholder(
        detection.value,
        detection.type,
      ),
    }))
    .sort((a, b) => b.detection.start - a.detection.start);

  let redactedText = text;

  for (const { detection, placeholder } of replacements) {
    redactedText =
      redactedText.slice(0, detection.start) +
      placeholder +
      redactedText.slice(detection.end);
  }

  return redactedText;
}

export function redact(
  text: string,
  detectors: readonly Detector[] = defaultDetectors,
  sessionMapping = new SessionMapping(),
): RedactResult {
  const detections = findDetections(text, detectors);
  const redactedText = applyDetections(text, detections, sessionMapping);

  return {
    redactedText,
    detections,
    mapping: sessionMapping.getMapping(),
  };
}

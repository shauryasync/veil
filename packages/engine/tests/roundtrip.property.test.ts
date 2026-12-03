import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { redact } from "../src/redact.js";
import { restore } from "../src/restore.js";
import corpus from "./fixtures/labeled-corpus.json" with { type: "json" };

const textCharacters = [
  ..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,.!?-_",
];
const fillerArbitrary = fc
  .array(fc.constantFrom(...textCharacters), {
    minLength: 1,
    maxLength: 12,
  })
  .map((characters) => characters.join(""));

const placeholderArbitrary = fc
  .tuple(fc.constantFrom("EMAIL", "API_KEY"), fc.integer({ min: 1, max: 9999 }))
  .map(([type, number]) => `[[VEIL:${type}_${number}]]`);

const corpusCaseArbitrary = fc.constantFrom(...corpus.cases);

const inputArbitrary = fc
  .tuple(
    fillerArbitrary,
    corpusCaseArbitrary,
    placeholderArbitrary,
    fillerArbitrary,
    fc.boolean(),
  )
  .map(([prefix, corpusCase, placeholder, suffix, sampleFirst]) => {
    const pieces = sampleFirst
      ? [corpusCase.text, placeholder]
      : [placeholder, corpusCase.text];
    return `${prefix}\n${pieces[0]}\n${pieces[1]}\n${suffix}`;
  });

describe("Engine Round-Trip Property Tests", () => {
  it("restores generated text containing filler, corpus secrets, and literal placeholders", () => {
    fc.assert(
      fc.property(inputArbitrary, (input) => {
        const result = redact(input);
        expect(restore(result.redactedText, result.mapping)).toBe(input);
      }),
    );
  });

  it("does not leave a labeled corpus value in generated redacted text", () => {
    fc.assert(
      fc.property(inputArbitrary, (input) => {
        const result = redact(input);
        for (const corpusCase of corpus.cases) {
          if (!input.includes(corpusCase.text)) {
            continue;
          }
          for (const label of corpusCase.expected) {
            expect(result.redactedText).not.toContain(label.value);
          }
        }
      }),
    );
  });
});

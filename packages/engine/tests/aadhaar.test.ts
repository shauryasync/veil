import { describe, expect, it } from "vitest";
import { aadhaarDetector } from "../src/detectors/aadhaar.js";

describe("aadhaarDetector", () => {
  it("detects a synthetic checksum-valid Aadhaar number embedded in text", () => {
    const input = "Customer record: Aadhaar number 584920176341 confirmed.";
    const result = aadhaarDetector.detect(input);

    expect(result).toEqual([
      {
        type: "AADHAAR",
        start: 32,
        end: 44,
        value: "584920176341",
        confidence: 1.0,
      },
    ]);

    const detection = result[0];
    if (detection === undefined) {
      throw new Error("Expected the Aadhaar detector to return one detection");
    }

    expect(input.slice(detection.start, detection.end)).toBe(detection.value);
  });

  it("detects a checksum-valid Aadhaar number written in 4-4-4 groups", () => {
    const value = "5849 2017 6341";
    const input = `Customer record: Aadhaar number ${value} confirmed.`;
    const result = aadhaarDetector.detect(input);
    const detection = result[0];

    expect(result).toHaveLength(1);
    expect(detection).toEqual({
      type: "AADHAAR",
      start: input.indexOf(value),
      end: input.indexOf(value) + value.length,
      value,
      confidence: 1.0,
    });

    if (detection === undefined) {
      throw new Error("Expected the Aadhaar detector to return one detection");
    }
    expect(input.slice(detection.start, detection.end)).toBe(detection.value);
  });

  it("rejects 12-digit candidates with incorrect Verhoeff check digits", () => {
    const invalidCheckDigits = ["0", "2", "3", "4", "5", "6", "7", "8", "9"];

    for (const checkDigit of invalidCheckDigits) {
      expect(aadhaarDetector.detect(`58492017634${checkDigit}`)).toEqual([]);
    }
  });

  it("shows that some varied 12-digit candidates pass the checksum", () => {
    const candidates = [
      "284920176340",
      "397461820573",
      "826194730582",
      "740293861504",
      "918273645012",
      "234567890123",
      "987654321098",
      "712345678905",
      "631908472516",
      "853204719638",
      "458120936742",
      "369205814738",
      "721460938275",
      "846392015724",
      "935718204683",
      "275839104627",
      "638417205936",
      "492760183514",
      "817263540918",
      "563908217465",
    ];
    const input = candidates.join(", ");

    expect(aadhaarDetector.detect(input).map(({ value }) => value)).toEqual([
      "740293861504",
      "275839104627",
    ]);
  });

  it("rejects a 12-digit number with an invalid Verhoeff checksum", () => {
    expect(aadhaarDetector.detect("584920176340")).toEqual([]);
  });

  it("rejects values with fewer or more than 12 digits", () => {
    expect(aadhaarDetector.detect("58492017634")).toEqual([]);
    expect(aadhaarDetector.detect("5849201763412")).toEqual([]);
  });

  it("rejects Aadhaar-shaped numbers beginning with 0 or 1", () => {
    expect(aadhaarDetector.detect("123456789010")).toEqual([]);
    expect(aadhaarDetector.detect("023456789012")).toEqual([]);
  });

  it("does not detect an Aadhaar-shaped sequence inside a longer identifier", () => {
    expect(aadhaarDetector.detect("X584920176341Y")).toEqual([]);
  });
});
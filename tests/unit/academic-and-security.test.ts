import { describe, expect, it } from "vitest";
import {
  calculateWeightedAverage,
  hasTimeOverlap,
  summarizeAttendance,
  validateTotalWeight,
} from "@/lib/academic/calculations";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { sanitizeText } from "@/lib/security/sanitize";
import { checkRateLimit, resetRateLimitStore } from "@/lib/security/rate-limit";

describe("Academic Calculations (Exact Decimal Arithmetic)", () => {
  it("computes weighted average accurately without floating point drift", () => {
    const result = calculateWeightedAverage([
      { score: "4.60", weightPercent: "30.00" },
      { score: "4.40", weightPercent: "30.00" },
      { score: "4.80", weightPercent: "40.00" },
    ]);

    expect(result.average).toBe("4.62");
    expect(result.totalWeightEvaluated).toBe("100.00");
    expect(result.approvalStatus).toBe("passed");
  });

  it("marks grades below 3.00 as failed and 3.00 as passed", () => {
    const failed = calculateWeightedAverage([
      { score: "2.99", weightPercent: "100.00" },
    ]);
    expect(failed.approvalStatus).toBe("failed");

    const passed = calculateWeightedAverage([
      { score: "3.00", weightPercent: "100.00" },
    ]);
    expect(passed.approvalStatus).toBe("passed");
  });

  it("validates assessment weight sum does not exceed 100%", () => {
    expect(validateTotalWeight(["30.00", "30.00"], "40.00").valid).toBe(true);
    expect(validateTotalWeight(["30.00", "30.00"], "40.01").valid).toBe(false);
    expect(validateTotalWeight(["50.00"], "0").valid).toBe(false);
  });

  it("detects schedule overlaps accurately and permits adjacent slots", () => {
    expect(
      hasTimeOverlap(
        { dayOfWeek: 1, startTime: "08:00", endTime: "10:00" },
        { dayOfWeek: 1, startTime: "09:30", endTime: "11:00" }
      )
    ).toBe(true);

    // Adjacent slots do NOT overlap
    expect(
      hasTimeOverlap(
        { dayOfWeek: 1, startTime: "08:00", endTime: "10:00" },
        { dayOfWeek: 1, startTime: "10:00", endTime: "12:00" }
      )
    ).toBe(false);

    // Different days do NOT overlap
    expect(
      hasTimeOverlap(
        { dayOfWeek: 1, startTime: "08:00", endTime: "10:00" },
        { dayOfWeek: 2, startTime: "08:00", endTime: "10:00" }
      )
    ).toBe(false);
  });

  it("triggers automatic attendance alerts above 20% or >= 3 absences", () => {
    const ok = summarizeAttendance(["present", "present", "present", "present", "absent"]);
    expect(ok.absenceRate).toBe(20);
    expect(ok.hasAlert).toBe(false);

    const highRate = summarizeAttendance(["present", "present", "absent"]);
    expect(highRate.hasAlert).toBe(true);

    const threeAbsences = summarizeAttendance([
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "absent",
      "absent",
      "absent",
    ]);
    expect(threeAbsences.absent).toBe(3);
    expect(threeAbsences.hasAlert).toBe(true);
  });
});

describe("Security Primitives (OWASP)", () => {
  it("hashes passwords with scrypt and unique random salts", async () => {
    const h1 = await hashPassword("SuperSecret2026!");
    const h2 = await hashPassword("SuperSecret2026!");

    expect(h1).not.toBe(h2);
    expect(await verifyPassword("SuperSecret2026!", h1)).toBe(true);
    expect(await verifyPassword("WrongPassword!", h1)).toBe(false);
  });

  it("strips XSS script payloads and inline handlers", () => {
    const dirty =
      '<script>alert("xss")</script><img src=x onerror=alert(1)>Hola <b>mundo</b> javascript:void(0)';
    const clean = sanitizeText(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror=");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("Hola mundo");
  });

  it("enforces sliding-window rate limiting", () => {
    resetRateLimitStore();
    expect(checkRateLimit("test-ip", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test-ip", 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit("test-ip", 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

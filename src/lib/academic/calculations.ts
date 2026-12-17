export const PASSING_GRADE = 3.0;
export const MIN_GRADE = 0.0;
export const MAX_GRADE = 5.0;
export const MAX_TOTAL_WEIGHT = 100.0;
export const ABSENCE_ALERT_PERCENT = 20;
export const ABSENCE_ALERT_COUNT = 3;

export interface WeightedScoreInput {
  score: string | number;
  weightPercent: string | number;
}

export interface WeightedAverageResult {
  average: string | null;
  totalWeightEvaluated: string;
  approvalStatus: "in_progress" | "passed" | "failed";
}

/**
 * Parses a decimal string or number into exact integer hundredths (x100)
 * to avoid IEEE-754 floating point drift in academic calculations.
 */
export function toHundredths(value: string | number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid numeric value: ${String(value)}`);
  }
  return Math.round(num * 100);
}

export function formatHundredths(hundredths: number): string {
  const sign = hundredths < 0 ? "-" : "";
  const abs = Math.abs(Math.round(hundredths));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

/**
 * Computes the weighted average over evaluated items using integer math.
 * Example: (4.60 * 30.00 + 4.40 * 30.00 + 4.80 * 40.00) / 100.00 = 4.62
 */
export function calculateWeightedAverage(
  items: WeightedScoreInput[]
): WeightedAverageResult {
  if (items.length === 0) {
    return {
      average: null,
      totalWeightEvaluated: "0.00",
      approvalStatus: "in_progress",
    };
  }

  let weightedSum = 0; // scaled by 10,000 (score*100 * weight*100)
  let totalWeightHundredths = 0; // scaled by 100

  for (const item of items) {
    const scoreH = toHundredths(item.score);
    const weightH = toHundredths(item.weightPercent);
    if (weightH <= 0) continue;
    weightedSum += scoreH * weightH;
    totalWeightHundredths += weightH;
  }

  if (totalWeightHundredths === 0) {
    return {
      average: null,
      totalWeightEvaluated: "0.00",
      approvalStatus: "in_progress",
    };
  }

  const avgHundredths = Math.round(weightedSum / totalWeightHundredths);
  const average = formatHundredths(avgHundredths);
  const passingH = toHundredths(PASSING_GRADE);

  return {
    average,
    totalWeightEvaluated: formatHundredths(totalWeightHundredths),
    approvalStatus: avgHundredths >= passingH ? "passed" : "failed",
  };
}

export function validateTotalWeight(
  existingWeights: Array<string | number>,
  additionalWeight: string | number
): { valid: boolean; totalWeight: string; remainingWeight: string } {
  const existingH = existingWeights.reduce<number>(
    (acc, w) => acc + toHundredths(w),
    0
  );
  const addH = toHundredths(additionalWeight);
  const totalH = existingH + addH;
  const maxH = toHundredths(MAX_TOTAL_WEIGHT);

  return {
    valid: addH > 0 && totalH <= maxH,
    totalWeight: formatHundredths(totalH),
    remainingWeight: formatHundredths(Math.max(0, maxH - totalH)),
  };
}

export interface TimeSlot {
  dayOfWeek: number;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export function timeToMinutes(hhmm: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!match) {
    throw new Error(`Invalid time format: ${hhmm}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function hasTimeOverlap(a: TimeSlot, b: TimeSlot): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  const aStart = timeToMinutes(a.startTime);
  const aEnd = timeToMinutes(a.endTime);
  const bStart = timeToMinutes(b.startTime);
  const bEnd = timeToMinutes(b.endTime);
  return aStart < bEnd && bStart < aEnd;
}

export interface AttendanceSummary {
  totalSessions: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendanceRate: number; // 0..100
  absenceRate: number; // 0..100
  hasAlert: boolean;
}

export function summarizeAttendance(
  statuses: Array<"present" | "absent" | "late" | "excused">
): AttendanceSummary {
  const totalSessions = statuses.length;
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;

  for (const s of statuses) {
    if (s === "present") present++;
    else if (s === "absent") absent++;
    else if (s === "late") late++;
    else if (s === "excused") excused++;
  }

  if (totalSessions === 0) {
    return {
      totalSessions: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      attendanceRate: 100,
      absenceRate: 0,
      hasAlert: false,
    };
  }

  const absenceRate = Math.round((absent / totalSessions) * 10000) / 100;
  const attendanceRate =
    Math.round(((present + late + excused) / totalSessions) * 10000) / 100;

  const hasAlert =
    absent >= ABSENCE_ALERT_COUNT || absenceRate > ABSENCE_ALERT_PERCENT;

  return {
    totalSessions,
    present,
    absent,
    late,
    excused,
    attendanceRate,
    absenceRate,
    hasAlert,
  };
}

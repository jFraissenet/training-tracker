import { prisma } from "@/lib/prisma";

interface StreamData {
  velocity_smooth?: { data: number[] };
  grade_smooth?: { data: number[] };
}

interface GradeBucket {
  gradePercent: number;
  speeds: number[];
}

/**
 * Calculate grade/speed stats from streams and store in DB.
 * Replaces existing stats for the activity.
 */
const EXCLUDED_SPORT_TYPES = [
  "Swim", "WeightTraining", "Yoga", "Workout",
];

export async function computeAndStoreGradeStats(
  activityId: string,
  streams: StreamData,
  activityDate: Date,
  sportType?: string
) {
  // Skip sports where grade/speed stats are irrelevant
  if (sportType && EXCLUDED_SPORT_TYPES.includes(sportType)) return;

  const velocities = streams.velocity_smooth?.data;
  const grades = streams.grade_smooth?.data;

  if (!velocities || !grades || velocities.length === 0) return;

  // Build 1% buckets
  const bucketMap = new Map<number, GradeBucket>();

  for (let i = 0; i < velocities.length; i++) {
    const speedKmh = velocities[i] * 3.6;
    if (speedKmh <= 0.5) continue; // Skip stopped points

    const grade = Math.round(grades[i] ?? 0);
    if (grade < -20 || grade > 25) continue; // Ignore extreme values

    if (!bucketMap.has(grade)) {
      bucketMap.set(grade, { gradePercent: grade, speeds: [] });
    }
    bucketMap.get(grade)!.speeds.push(speedKmh);
  }

  // Compute stats per bucket (min 3 points)
  const statsToInsert: {
    activityId: string;
    gradePercent: number;
    avgSpeed: number;
    minSpeed: number;
    maxSpeed: number;
    pointCount: number;
    date: Date;
  }[] = [];

  for (const bucket of bucketMap.values()) {
    if (bucket.speeds.length < 3) continue;

    // Trim top/bottom 5% outliers
    const sorted = [...bucket.speeds].sort((a, b) => a - b);
    const trimStart = Math.floor(sorted.length * 0.05);
    const trimEnd = Math.max(trimStart + 1, sorted.length - Math.floor(sorted.length * 0.05));
    const trimmed = sorted.slice(trimStart, trimEnd);

    const avg = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;

    statsToInsert.push({
      activityId,
      gradePercent: bucket.gradePercent,
      avgSpeed: Math.round(avg * 100) / 100,
      minSpeed: Math.round(trimmed[0] * 100) / 100,
      maxSpeed: Math.round(trimmed[trimmed.length - 1] * 100) / 100,
      pointCount: bucket.speeds.length,
      date: activityDate,
    });
  }

  if (statsToInsert.length === 0) return;

  // Delete existing stats for this activity then insert new ones
  await prisma.gradeSpeedStats.deleteMany({
    where: { activityId },
  });

  await prisma.gradeSpeedStats.createMany({
    data: statsToInsert,
  });
}

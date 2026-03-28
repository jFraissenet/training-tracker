import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.stravaId) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { stravaId: session.stravaId },
    });
    if (!user) {
      return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const sportTypeFilter = searchParams.get("sport_type");

    const sportWhere = sportTypeFilter ? { sportType: sportTypeFilter } : {};

    // All activities
    const activities = await prisma.activity.findMany({
      where: { userId: user.id, ...sportWhere },
      select: {
        id: true,
        stravaId: true,
        name: true,
        sportType: true,
        distance: true,
        movingTime: true,
        elapsedTime: true,
        totalElevationGain: true,
        startDateLocal: true,
        averageSpeed: true,
        maxSpeed: true,
        averageHeartrate: true,
        maxHeartrate: true,
        calories: true,
      },
      orderBy: { startDateLocal: "asc" },
    });

    // --- Global totals ---
    const totals = {
      count: activities.length,
      distance: activities.reduce((s, a) => s + a.distance, 0),
      movingTime: activities.reduce((s, a) => s + a.movingTime, 0),
      elevation: activities.reduce((s, a) => s + a.totalElevationGain, 0),
      calories: activities.reduce((s, a) => s + (a.calories ?? 0), 0),
    };

    // --- Sport type distribution ---
    const sportDistribution: Record<string, { count: number; distance: number; time: number }> = {};
    for (const a of activities) {
      if (!sportDistribution[a.sportType]) {
        sportDistribution[a.sportType] = { count: 0, distance: 0, time: 0 };
      }
      sportDistribution[a.sportType].count++;
      sportDistribution[a.sportType].distance += a.distance;
      sportDistribution[a.sportType].time += a.movingTime;
    }

    // --- Monthly volume ---
    const monthlyMap: Record<string, { distance: number; time: number; elevation: number; count: number }> = {};
    for (const a of activities) {
      const month = a.startDateLocal.toISOString().slice(0, 7); // YYYY-MM
      if (!monthlyMap[month]) {
        monthlyMap[month] = { distance: 0, time: 0, elevation: 0, count: 0 };
      }
      monthlyMap[month].distance += a.distance;
      monthlyMap[month].time += a.movingTime;
      monthlyMap[month].elevation += a.totalElevationGain;
      monthlyMap[month].count++;
    }
    const monthly = Object.entries(monthlyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data }));

    // --- Weekly volume ---
    const weeklyMap: Record<string, { distance: number; time: number; elevation: number; count: number }> = {};
    for (const a of activities) {
      const d = new Date(a.startDateLocal);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const monday = new Date(d.setDate(diff));
      const week = monday.toISOString().slice(0, 10);
      if (!weeklyMap[week]) {
        weeklyMap[week] = { distance: 0, time: 0, elevation: 0, count: 0 };
      }
      weeklyMap[week].distance += a.distance;
      weeklyMap[week].time += a.movingTime;
      weeklyMap[week].elevation += a.totalElevationGain;
      weeklyMap[week].count++;
    }
    const weekly = Object.entries(weeklyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, data]) => ({ week, ...data }));

    // --- Pace/speed evolution (per activity, chronological) ---
    const paceEvolution = activities
      .filter((a) => a.averageSpeed > 0)
      .map((a) => ({
        date: a.startDateLocal.toISOString().slice(0, 10),
        name: a.name,
        sportType: a.sportType,
        avgSpeedKmh: Math.round(a.averageSpeed * 3.6 * 100) / 100,
        avgPaceMinKm: a.averageSpeed > 0 ? Math.round((1000 / a.averageSpeed / 60) * 100) / 100 : 0,
        distance: a.distance,
      }));

    // --- Elevation profile evolution ---
    const elevationEvolution = activities
      .filter((a) => a.totalElevationGain > 0)
      .map((a) => ({
        date: a.startDateLocal.toISOString().slice(0, 10),
        name: a.name,
        sportType: a.sportType,
        elevation: Math.round(a.totalElevationGain),
        distance: a.distance,
        elevationPerKm: a.distance > 0 ? Math.round((a.totalElevationGain / (a.distance / 1000)) * 10) / 10 : 0,
      }));

    // Monthly elevation
    const monthlyElevation = Object.entries(monthlyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        elevation: Math.round(data.elevation),
        count: data.count,
      }));

    // --- HR evolution ---
    const hrEvolution = activities
      .filter((a) => a.averageHeartrate && a.averageHeartrate > 0)
      .map((a) => ({
        date: a.startDateLocal.toISOString().slice(0, 10),
        name: a.name,
        sportType: a.sportType,
        avgHr: Math.round(a.averageHeartrate!),
        maxHr: a.maxHeartrate ? Math.round(a.maxHeartrate) : null,
      }));

    // --- Records ---
    const records = {
      longestDistance: activities.reduce((best, a) => a.distance > (best?.distance ?? 0) ? a : best, activities[0]),
      longestTime: activities.reduce((best, a) => a.movingTime > (best?.movingTime ?? 0) ? a : best, activities[0]),
      mostElevation: activities.reduce((best, a) => a.totalElevationGain > (best?.totalElevationGain ?? 0) ? a : best, activities[0]),
      fastestSpeed: activities.reduce((best, a) => a.maxSpeed > (best?.maxSpeed ?? 0) ? a : best, activities[0]),
      highestAvgHr: activities.filter((a) => a.averageHeartrate).reduce((best, a) => (a.averageHeartrate ?? 0) > (best?.averageHeartrate ?? 0) ? a : best, activities[0]),
      mostCalories: activities.filter((a) => a.calories).reduce((best, a) => (a.calories ?? 0) > (best?.calories ?? 0) ? a : best, activities[0]),
    };

    const formatRecord = (a: typeof activities[0] | undefined) => {
      if (!a) return null;
      return { name: a.name, date: a.startDateLocal.toISOString().slice(0, 10), stravaId: a.stravaId.toString() };
    };

    // --- Grade/speed stats (aggregated across all activities) ---
    const gradeStats = await prisma.gradeSpeedStats.findMany({
      where: {
        activity: { userId: user.id, ...sportWhere },
      },
      select: {
        gradePercent: true,
        avgSpeed: true,
        minSpeed: true,
        maxSpeed: true,
        pointCount: true,
      },
      orderBy: { gradePercent: "asc" },
    });

    // Aggregate grade stats across activities
    const gradeAggMap: Record<number, { speeds: number[]; mins: number[]; maxs: number[]; totalPoints: number }> = {};
    for (const gs of gradeStats) {
      if (!gradeAggMap[gs.gradePercent]) {
        gradeAggMap[gs.gradePercent] = { speeds: [], mins: [], maxs: [], totalPoints: 0 };
      }
      gradeAggMap[gs.gradePercent].speeds.push(gs.avgSpeed);
      gradeAggMap[gs.gradePercent].mins.push(gs.minSpeed);
      gradeAggMap[gs.gradePercent].maxs.push(gs.maxSpeed);
      gradeAggMap[gs.gradePercent].totalPoints += gs.pointCount;
    }

    const gradeSpeedAgg = Object.entries(gradeAggMap)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .map(([grade, data]) => ({
        gradePercent: parseInt(grade),
        avgSpeed: Math.round((data.speeds.reduce((a, b) => a + b, 0) / data.speeds.length) * 100) / 100,
        minSpeed: Math.round(Math.min(...data.mins) * 100) / 100,
        maxSpeed: Math.round(Math.max(...data.maxs) * 100) / 100,
        activityCount: data.speeds.length,
        totalPoints: data.totalPoints,
      }));

    // --- Grade/speed evolution over time (for a specific grade, e.g. 0%) ---
    const gradeEvolution = await prisma.gradeSpeedStats.findMany({
      where: {
        activity: { userId: user.id, ...sportWhere },
        gradePercent: { in: [-5, 0, 5, 10] },
      },
      select: {
        gradePercent: true,
        avgSpeed: true,
        date: true,
        activity: { select: { name: true } },
      },
      orderBy: { date: "asc" },
    });

    const gradeEvolutionFormatted = gradeEvolution.map((g) => ({
      date: g.date.toISOString().slice(0, 10),
      gradePercent: g.gradePercent,
      avgSpeed: g.avgSpeed,
      activityName: g.activity.name,
    }));

    return NextResponse.json({
      totals,
      sportDistribution,
      monthly,
      weekly,
      paceEvolution,
      elevationEvolution,
      monthlyElevation,
      hrEvolution,
      records: {
        longestDistance: { ...formatRecord(records.longestDistance), value: records.longestDistance?.distance },
        longestTime: { ...formatRecord(records.longestTime), value: records.longestTime?.movingTime },
        mostElevation: { ...formatRecord(records.mostElevation), value: records.mostElevation?.totalElevationGain },
        fastestSpeed: { ...formatRecord(records.fastestSpeed), value: records.fastestSpeed?.maxSpeed },
        highestAvgHr: { ...formatRecord(records.highestAvgHr), value: records.highestAvgHr?.averageHeartrate },
        mostCalories: { ...formatRecord(records.mostCalories), value: records.mostCalories?.calories },
      },
      gradeSpeedAgg,
      gradeEvolution: gradeEvolutionFormatted,
    });
  } catch (err) {
    console.error("Stats error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

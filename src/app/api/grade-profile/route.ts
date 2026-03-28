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

    const sportType = request.nextUrl.searchParams.get("sport_type") || "Run";

    // Get all activities with grade/speed stats for this sport
    const activities = await prisma.activity.findMany({
      where: {
        userId: user.id,
        sportType: sportType,
        gradeSpeedStats: { some: {} },
      },
      select: {
        id: true,
        stravaId: true,
        name: true,
        startDateLocal: true,
        distance: true,
        averageSpeed: true,
        gradeSpeedStats: {
          select: {
            gradePercent: true,
            avgSpeed: true,
          },
        },
      },
      orderBy: { startDateLocal: "desc" },
    });

    // Format activities for frontend
    const activitiesData = activities.map((a) => ({
      id: a.id,
      stravaId: a.stravaId.toString(),
      name: a.name,
      date: a.startDateLocal.toISOString().slice(0, 10),
      distance: a.distance,
      averageSpeed: a.averageSpeed,
      gradeStats: a.gradeSpeedStats.map((gs) => ({
        gradePercent: gs.gradePercent,
        avgSpeed: gs.avgSpeed,
      })),
    }));

    // Get available sport types
    const sportTypes = await prisma.activity.groupBy({
      by: ["sportType"],
      where: {
        userId: user.id,
        gradeSpeedStats: { some: {} },
      },
    });

    return NextResponse.json({
      activities: activitiesData,
      sportType,
      availableSportTypes: sportTypes.map((s) => s.sportType),
    });
  } catch (err) {
    console.error("Grade profile error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

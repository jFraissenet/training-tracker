import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";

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
    const sportTypes = searchParams.get("sport_types");
    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const distanceMin = searchParams.get("distance_min");
    const distanceMax = searchParams.get("distance_max");
    const sortBy = searchParams.get("sort_by") || "startDateLocal";
    const sortOrder = searchParams.get("sort_order") || "desc";

    const where: Prisma.ActivityWhereInput = { userId: user.id };

    if (sportTypes) {
      const types = sportTypes.split(",").filter(Boolean);
      if (types.length === 1) {
        where.sportType = types[0];
      } else if (types.length > 1) {
        where.sportType = { in: types };
      }
    }
    if (dateFrom || dateTo) {
      where.startDateLocal = {};
      if (dateFrom) where.startDateLocal.gte = new Date(dateFrom);
      if (dateTo) where.startDateLocal.lte = new Date(dateTo + "T23:59:59");
    }
    if (distanceMin || distanceMax) {
      where.distance = {};
      if (distanceMin) where.distance.gte = parseFloat(distanceMin) * 1000;
      if (distanceMax) where.distance.lte = parseFloat(distanceMax) * 1000;
    }

    const activities = await prisma.activity.findMany({
      where,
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
        averageCadence: true,
        averageWatts: true,
        calories: true,
        hasStreams: true,
      },
      orderBy: { [sortBy]: sortOrder },
    });

    // Serialize BigInt
    const result = activities.map((a) => ({
      ...a,
      stravaId: a.stravaId.toString(),
    }));

    return NextResponse.json({ activities: result, total: result.length });
  } catch (err) {
    console.error("Activities list error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

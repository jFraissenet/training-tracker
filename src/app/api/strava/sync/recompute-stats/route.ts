import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeAndStoreGradeStats } from "@/lib/gradeStats";
import { NextResponse } from "next/server";

export async function POST() {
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

    const activities = await prisma.activity.findMany({
      where: { userId: user.id, hasStreams: true },
      select: { id: true, streams: true, startDateLocal: true, name: true, sportType: true },
    });

    let processed = 0;
    let errors = 0;

    for (const act of activities) {
      try {
        if (act.streams && typeof act.streams === "object") {
          await computeAndStoreGradeStats(
            act.id,
            act.streams as Record<string, { data: number[] }>,
            act.startDateLocal,
            act.sportType
          );
        }
        processed++;
      } catch {
        errors++;
      }
    }

    return NextResponse.json({
      processed,
      errors,
      total: activities.length,
    });
  } catch (err) {
    console.error("Recompute stats error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

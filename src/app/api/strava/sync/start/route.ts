import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StravaActivitySummary, fetchActivityStreams } from "@/lib/strava";
import { computeAndStoreGradeStats } from "@/lib/gradeStats";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300; // 5 min max for serverless

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { activities }: { activities: StravaActivitySummary[] } = body;

    if (!activities || activities.length === 0) {
      return NextResponse.json({ error: "Aucune activité" }, { status: 400 });
    }

    // Filter out already fully synced
    const stravaIds = activities.map((a) => BigInt(a.id));
    const existing = await prisma.activity.findMany({
      where: { stravaId: { in: stravaIds }, userId: user.id, hasStreams: true },
      select: { stravaId: true },
    });
    const existingSet = new Set(existing.map((a) => a.stravaId.toString()));
    const toSync = activities.filter((a) => !existingSet.has(a.id.toString()));

    if (toSync.length === 0) {
      return NextResponse.json({ synced: 0, failed: 0, skipped: activities.length });
    }

    // Use streaming response to send progress
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        function sendProgress(data: Record<string, unknown>) {
          controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        }

        let synced = 0;
        let failed = 0;
        const total = toSync.length;

        sendProgress({ type: "start", total, skipped: activities.length - toSync.length });

        for (const activity of toSync) {
          try {
            // Save metadata
            await prisma.activity.upsert({
              where: { stravaId: BigInt(activity.id) },
              update: {
                name: activity.name,
                sportType: activity.sport_type,
                distance: activity.distance,
                movingTime: activity.moving_time,
                elapsedTime: activity.elapsed_time,
                totalElevationGain: activity.total_elevation_gain,
                startDateLocal: new Date(activity.start_date_local),
                averageSpeed: activity.average_speed,
                maxSpeed: activity.max_speed,
                averageHeartrate: activity.average_heartrate ?? null,
                maxHeartrate: activity.max_heartrate ?? null,
                averageCadence: activity.average_cadence ?? null,
                averageWatts: activity.average_watts ?? null,
                calories: activity.calories ?? null,
              },
              create: {
                stravaId: BigInt(activity.id),
                userId: user.id,
                name: activity.name,
                sportType: activity.sport_type,
                distance: activity.distance,
                movingTime: activity.moving_time,
                elapsedTime: activity.elapsed_time,
                totalElevationGain: activity.total_elevation_gain,
                startDateLocal: new Date(activity.start_date_local),
                averageSpeed: activity.average_speed,
                maxSpeed: activity.max_speed,
                averageHeartrate: activity.average_heartrate ?? null,
                maxHeartrate: activity.max_heartrate ?? null,
                averageCadence: activity.average_cadence ?? null,
                averageWatts: activity.average_watts ?? null,
                calories: activity.calories ?? null,
              },
            });

            // Fetch and save streams
            const streams = await fetchActivityStreams(session.accessToken, activity.id);
            const dbActivity = await prisma.activity.update({
              where: { stravaId: BigInt(activity.id) },
              data: { streams: streams ?? undefined, hasStreams: !!streams },
            });

            // Compute and store grade/speed stats (non-blocking)
            try {
              if (streams && typeof streams === "object") {
                await computeAndStoreGradeStats(
                  dbActivity.id,
                  streams as Record<string, { data: number[] }>,
                  new Date(activity.start_date_local),
                  activity.sport_type
                );
              }
            } catch (statsErr) {
              console.error("Grade stats error for", activity.name, ":", statsErr);
              // Don't fail the whole sync for stats errors
            }

            synced++;
            sendProgress({
              type: "progress",
              synced,
              failed,
              total,
              current: activity.name,
            });
          } catch (err) {
            failed++;
            sendProgress({
              type: "progress",
              synced,
              failed,
              total,
              current: activity.name,
              error: String(err),
            });
          }
        }

        sendProgress({ type: "done", synced, failed, total });
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (err) {
    console.error("Sync error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

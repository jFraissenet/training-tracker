import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_ENABLED_SPORTS, DEFAULT_STATS_BY_SPORT } from "@/lib/statsConfig";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.stravaId) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { stravaId: session.stravaId },
      include: { settings: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
    }

    // If no settings exist, create defaults
    if (!user.settings) {
      const defaultStats: Record<string, string[]> = {
        Tous: DEFAULT_STATS_BY_SPORT["Tous"] || ["totals", "records", "sport_distribution"],
      };
      for (const sport of DEFAULT_ENABLED_SPORTS) {
        defaultStats[sport] = DEFAULT_STATS_BY_SPORT[sport] || ["totals", "records"];
      }

      const settings = await prisma.userSettings.create({
        data: {
          userId: user.id,
          enabledSports: DEFAULT_ENABLED_SPORTS,
          statsBySport: defaultStats,
        },
      });

      return NextResponse.json({
        enabledSports: settings.enabledSports,
        statsBySport: settings.statsBySport,
      });
    }

    return NextResponse.json({
      enabledSports: user.settings.enabledSports,
      statsBySport: user.settings.statsBySport,
    });
  } catch (err) {
    console.error("Settings GET error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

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
    const { enabledSports, statsBySport } = body;

    await prisma.userSettings.upsert({
      where: { userId: user.id },
      update: {
        enabledSports: enabledSports ?? undefined,
        statsBySport: statsBySport ?? undefined,
      },
      create: {
        userId: user.id,
        enabledSports: enabledSports ?? [],
        statsBySport: statsBySport ?? {},
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Settings POST error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

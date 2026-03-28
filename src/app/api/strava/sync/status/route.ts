import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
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

    const syncedCount = await prisma.activity.count({
      where: { userId: user.id },
    });

    return NextResponse.json({ syncedCount });
  } catch (err) {
    console.error("Sync status error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    const activity = await prisma.activity.findFirst({
      where: { stravaId: BigInt(id), userId: user.id },
    });

    if (!activity) {
      return NextResponse.json({ error: "Activité introuvable" }, { status: 404 });
    }

    return NextResponse.json({
      ...activity,
      stravaId: activity.stravaId.toString(),
    });
  } catch (err) {
    console.error("Activity detail error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  const res = await fetch(
    `https://www.strava.com/api/v3/activities/${id}`,
    {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    }
  );

  if (!res.ok) {
    const error = await res.text();
    return NextResponse.json(
      { error: `Strava API error: ${res.status}`, details: error },
      { status: res.status }
    );
  }

  const data = await res.json();
  return NextResponse.json(data);
}

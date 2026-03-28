import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.accessToken) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const { id } = await params;

    const res = await fetch(
      `https://www.strava.com/api/v3/routes/${id}/export_gpx`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } }
    );

    if (!res.ok) {
      const errorBody = await res.text();
      console.error(`GPX export failed: route ${id}, status ${res.status}, body: ${errorBody}`);
      return NextResponse.json(
        { error: `Strava error ${res.status}`, routeId: id, details: errorBody },
        { status: res.status }
      );
    }

    const gpxText = await res.text();
    return new Response(gpxText, {
      headers: { "Content-Type": "application/gpx+xml" },
    });
  } catch (err) {
    console.error("GPX export error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

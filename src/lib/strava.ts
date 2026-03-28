const STRAVA_API = "https://www.strava.com/api/v3";

export interface RateLimits {
  fifteen_min: { used: number; limit: number };
  daily: { used: number; limit: number };
}

export function parseRateLimits(headers: Headers): RateLimits {
  const usage = headers.get("x-ratelimit-usage")?.split(",") ?? ["0", "0"];
  const limit = headers.get("x-ratelimit-limit")?.split(",") ?? ["100", "1000"];
  return {
    fifteen_min: { used: parseInt(usage[0]), limit: parseInt(limit[0]) },
    daily: { used: parseInt(usage[1]), limit: parseInt(limit[1]) },
  };
}

export async function stravaFetch(
  accessToken: string,
  path: string
): Promise<Response> {
  return fetch(`${STRAVA_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export interface StravaActivitySummary {
  id: number;
  name: string;
  sport_type: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  total_elevation_gain: number;
  start_date_local: string;
  average_speed: number;
  max_speed: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_cadence?: number;
  average_watts?: number;
  calories?: number;
}

/** Fetch activities page by page (max 200 per page) */
export async function fetchActivitiesList(
  accessToken: string,
  options: { after?: number; before?: number; perPage?: number; page?: number }
): Promise<{ activities: StravaActivitySummary[]; rateLimits: RateLimits }> {
  const params = new URLSearchParams();
  params.set("per_page", String(options.perPage ?? 200));
  params.set("page", String(options.page ?? 1));
  if (options.after) params.set("after", String(options.after));
  if (options.before) params.set("before", String(options.before));

  const res = await stravaFetch(
    accessToken,
    `/athlete/activities?${params.toString()}`
  );

  if (!res.ok) {
    const rateLimits = parseRateLimits(res.headers);
    throw new Error(
      `Strava error ${res.status}` +
      (res.status === 429 ? ` — Rate limited (${rateLimits.fifteen_min.used}/${rateLimits.fifteen_min.limit} req/15min)` : "")
    );
  }

  const activities = await res.json();
  const rateLimits = parseRateLimits(res.headers);
  return { activities, rateLimits };
}

/** Fetch all activities across all pages — returns last known rate limits */
export async function fetchAllActivities(
  accessToken: string,
  options: { after?: number; before?: number }
): Promise<{ activities: StravaActivitySummary[]; rateLimits: RateLimits }> {
  const all: StravaActivitySummary[] = [];
  let page = 1;
  let rateLimits: RateLimits = { fifteen_min: { used: 0, limit: 100 }, daily: { used: 0, limit: 1000 } };

  while (true) {
    const result = await fetchActivitiesList(accessToken, {
      ...options,
      page,
      perPage: 200,
    });
    all.push(...result.activities);
    rateLimits = result.rateLimits;
    if (result.activities.length < 200) break;
    page++;
  }

  return { activities: all, rateLimits };
}

/** Fetch streams for a single activity */
export async function fetchActivityStreams(
  accessToken: string,
  activityId: number | bigint
): Promise<unknown> {
  const keys =
    "time,latlng,distance,altitude,velocity_smooth,heartrate,cadence,watts,temp,moving,grade_smooth";
  const res = await stravaFetch(
    accessToken,
    `/activities/${activityId}/streams?keys=${keys}&key_by_type=true`
  );

  if (!res.ok) return null;
  return res.json();
}

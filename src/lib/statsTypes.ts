export interface Stats {
  totals: { count: number; distance: number; movingTime: number; elevation: number; calories: number };
  sportDistribution: Record<string, { count: number; distance: number; time: number }>;
  monthly: Array<{ month: string; distance: number; time: number; elevation: number; count: number }>;
  weekly: Array<{ week: string; distance: number; time: number; elevation: number; count: number }>;
  paceEvolution: Array<{ date: string; name: string; sportType: string; avgSpeedKmh: number; avgPaceMinKm: number; distance: number }>;
  elevationEvolution: Array<{ date: string; name: string; sportType: string; elevation: number; distance: number; elevationPerKm: number }>;
  monthlyElevation: Array<{ month: string; elevation: number; count: number }>;
  hrEvolution: Array<{ date: string; name: string; sportType: string; avgHr: number; maxHr: number | null }>;
  records: Record<string, { name: string; date: string; stravaId: string; value: number } | null>;
  gradeSpeedAgg: Array<{ gradePercent: number; avgSpeed: number; minSpeed: number; maxSpeed: number; activityCount: number; totalPoints: number }>;
  gradeEvolution: Array<{ date: string; gradePercent: number; avgSpeed: number; activityName: string }>;
}

export function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h${m.toString().padStart(2, "0")}`;
  return `${m}min`;
}

export function formatDistance(meters: number) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

export function speedToPace(kmh: number): string {
  if (kmh <= 0) return "-";
  const minPerKm = 60 / kmh;
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function bucketColor(grade: number): string {
  if (grade <= -10) return "#8b5cf6";
  if (grade <= -5) return "#3b82f6";
  if (grade <= -2) return "#60a5fa";
  if (grade <= 2) return "#6b7280";
  if (grade <= 5) return "#22c55e";
  if (grade <= 8) return "#84cc16";
  if (grade <= 10) return "#eab308";
  if (grade <= 13) return "#f97316";
  return "#dc2626";
}

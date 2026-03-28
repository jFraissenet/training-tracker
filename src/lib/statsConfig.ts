// All available sport types
export const ALL_SPORT_TYPES = [
  "Run",
  "TrailRun",
  "Ride",
  "VirtualRide",
  "Swim",
  "Hike",
  "Walk",
  "WeightTraining",
  "Workout",
  "Yoga",
] as const;

// All available stat widgets with labels
export const ALL_STATS = [
  { id: "totals", label: "Totaux globaux", description: "Distance, temps, dénivelé, calories" },
  { id: "records", label: "Records personnels", description: "Meilleure distance, vitesse, FC, etc." },
  { id: "volume", label: "Volume", description: "Distance, temps, dénivelé par semaine ou par mois" },
  { id: "pace_evolution", label: "Evolution vitesse", description: "Vitesse moyenne par activité dans le temps" },
  { id: "hr_evolution", label: "Evolution FC", description: "Fréquence cardiaque par activité dans le temps" },
  { id: "elevation_profile", label: "Profil d'altitude", description: "Dénivelé moyen, min/max altitude, D+/D- par activité dans le temps" },
  { id: "grade_speed", label: "Vitesse par pente", description: "Vitesse moyenne par % de pente (agrégé)" },
  { id: "grade_evolution", label: "Evolution vitesse/pente", description: "Progression de la vitesse par pente dans le temps" },
  { id: "sport_distribution", label: "Répartition par sport", description: "Camemberts par nombre et distance" },
] as const;

export type StatId = (typeof ALL_STATS)[number]["id"];

// Stats that only make sense for a single sport type (not "Tous")
export const SINGLE_SPORT_ONLY_STATS: StatId[] = [
  "records",
  "pace_evolution",
  "elevation_profile",
  "grade_speed",
  "grade_evolution",
];

// Default enabled sports for new users
export const DEFAULT_ENABLED_SPORTS = ["Run", "Ride", "Swim"];

// Default stats per sport type
export const DEFAULT_STATS_BY_SPORT: Record<string, StatId[]> = {
  Tous: ["totals", "volume", "hr_evolution", "sport_distribution"],
  Run: ["totals", "records", "volume", "pace_evolution", "hr_evolution", "elevation_profile", "grade_speed", "grade_evolution"],
  TrailRun: ["totals", "records", "volume", "pace_evolution", "hr_evolution", "elevation_profile", "grade_speed", "grade_evolution"],
  Ride: ["totals", "records", "volume", "pace_evolution", "hr_evolution", "elevation_profile", "grade_speed", "grade_evolution"],
  VirtualRide: ["totals", "records", "volume", "pace_evolution", "hr_evolution"],
  Swim: ["totals", "records", "volume", "pace_evolution", "hr_evolution"],
  Hike: ["totals", "records", "volume", "pace_evolution", "hr_evolution", "elevation_profile", "grade_speed"],
  Walk: ["totals", "records", "volume", "pace_evolution"],
  WeightTraining: ["totals", "records", "volume"],
  Workout: ["totals", "records", "volume"],
  Yoga: ["totals", "records"],
};

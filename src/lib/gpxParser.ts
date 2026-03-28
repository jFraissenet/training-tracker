export interface GpxPoint {
  lat: number;
  lon: number;
  ele: number;
  distanceFromStart: number; // meters
}

export interface GpxSegment {
  startDistance: number; // meters
  endDistance: number;
  distance: number; // meters
  startEle: number;
  endEle: number;
  elevationGain: number;
  elevationLoss: number;
  gradePercent: number;
  estimatedSpeed: number | null; // km/h, filled later
  estimatedTime: number | null; // seconds, filled later
}

export interface GpxData {
  name: string;
  points: GpxPoint[];
  totalDistance: number;
  totalElevationGain: number;
  totalElevationLoss: number;
  minElevation: number;
  maxElevation: number;
}

/** Haversine distance between two GPS points in meters */
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** Parse a GPX file content string */
export function parseGpx(xmlString: string): GpxData {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, "text/xml");

  // Get track name
  const nameEl = doc.querySelector("trk > name") || doc.querySelector("rte > name");
  const name = nameEl?.textContent || "Itinéraire importé";

  // Get track points (support both <trkpt> and <rtept>)
  const trkpts = doc.querySelectorAll("trkpt");
  const rtepts = doc.querySelectorAll("rtept");
  const pointElements = trkpts.length > 0 ? trkpts : rtepts;

  const points: GpxPoint[] = [];
  let totalDistance = 0;

  for (let i = 0; i < pointElements.length; i++) {
    const pt = pointElements[i];
    const lat = parseFloat(pt.getAttribute("lat") || "0");
    const lon = parseFloat(pt.getAttribute("lon") || "0");
    const eleEl = pt.querySelector("ele");
    const ele = eleEl ? parseFloat(eleEl.textContent || "0") : 0;

    if (i > 0) {
      const prev = points[i - 1];
      totalDistance += haversine(prev.lat, prev.lon, lat, lon);
    }

    points.push({ lat, lon, ele, distanceFromStart: totalDistance });
  }

  // Calculate totals
  let totalGain = 0;
  let totalLoss = 0;
  let minEle = Infinity;
  let maxEle = -Infinity;

  for (let i = 0; i < points.length; i++) {
    if (points[i].ele < minEle) minEle = points[i].ele;
    if (points[i].ele > maxEle) maxEle = points[i].ele;
    if (i > 0) {
      const diff = points[i].ele - points[i - 1].ele;
      if (diff > 0) totalGain += diff;
      else totalLoss += Math.abs(diff);
    }
  }

  return {
    name,
    points,
    totalDistance,
    totalElevationGain: totalGain,
    totalElevationLoss: totalLoss,
    minElevation: minEle === Infinity ? 0 : minEle,
    maxElevation: maxEle === -Infinity ? 0 : maxEle,
  };
}

/**
 * Split GPX data into segments of fixed distance (default 200m).
 * Each segment gets a grade calculated from elevation change.
 */
export function computeSegments(gpx: GpxData, segmentLength: number = 200): GpxSegment[] {
  if (gpx.points.length < 2) return [];

  const segments: GpxSegment[] = [];
  let segStart = 0;
  let segStartEle = gpx.points[0].ele;

  for (let i = 1; i < gpx.points.length; i++) {
    const dist = gpx.points[i].distanceFromStart - gpx.points[segStart].distanceFromStart;

    if (dist >= segmentLength || i === gpx.points.length - 1) {
      const startDist = gpx.points[segStart].distanceFromStart;
      const endDist = gpx.points[i].distanceFromStart;
      const segDist = endDist - startDist;
      const endEle = gpx.points[i].ele;
      const eleDiff = endEle - segStartEle;

      // Calculate gain/loss within segment
      let gain = 0;
      let loss = 0;
      for (let j = segStart + 1; j <= i; j++) {
        const d = gpx.points[j].ele - gpx.points[j - 1].ele;
        if (d > 0) gain += d;
        else loss += Math.abs(d);
      }

      const grade = segDist > 0 ? (eleDiff / segDist) * 100 : 0;

      segments.push({
        startDistance: startDist,
        endDistance: endDist,
        distance: segDist,
        startEle: segStartEle,
        endEle: endEle,
        elevationGain: gain,
        elevationLoss: loss,
        gradePercent: Math.round(grade * 10) / 10,
        estimatedSpeed: null,
        estimatedTime: null,
      });

      segStart = i;
      segStartEle = endEle;
    }
  }

  return segments;
}

/**
 * Apply speed estimates to segments based on a grade/speed profile.
 * The profile maps grade percentages to average speeds in km/h.
 */
export function estimateSegments(
  segments: GpxSegment[],
  gradeProfile: Map<number, number> // gradePercent -> avgSpeed km/h
): GpxSegment[] {
  return segments.map((seg) => {
    const roundedGrade = Math.round(seg.gradePercent);

    // Find the closest grade in the profile
    let speed = gradeProfile.get(roundedGrade);

    if (speed === undefined) {
      // Interpolate from nearest grades
      const grades = Array.from(gradeProfile.keys()).sort((a, b) => a - b);
      if (grades.length === 0) return seg;

      if (roundedGrade <= grades[0]) {
        speed = gradeProfile.get(grades[0])!;
      } else if (roundedGrade >= grades[grades.length - 1]) {
        speed = gradeProfile.get(grades[grades.length - 1])!;
      } else {
        // Linear interpolation
        let lower = grades[0];
        let upper = grades[grades.length - 1];
        for (const g of grades) {
          if (g <= roundedGrade) lower = g;
          if (g >= roundedGrade) { upper = g; break; }
        }
        const lowerSpeed = gradeProfile.get(lower)!;
        const upperSpeed = gradeProfile.get(upper)!;
        if (upper === lower) {
          speed = lowerSpeed;
        } else {
          const ratio = (roundedGrade - lower) / (upper - lower);
          speed = lowerSpeed + ratio * (upperSpeed - lowerSpeed);
        }
      }
    }

    const distKm = seg.distance / 1000;
    const timeHours = speed > 0 ? distKm / speed : 0;
    const timeSeconds = Math.round(timeHours * 3600);

    return {
      ...seg,
      estimatedSpeed: Math.round(speed * 10) / 10,
      estimatedTime: timeSeconds,
    };
  });
}

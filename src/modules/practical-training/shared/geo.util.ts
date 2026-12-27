import { LocationVerificationStatus } from '../../../../prisma/generated/client';

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export interface GpsVerificationInput {
  latitude?: number | null;
  longitude?: number | null;
  permissionDenied?: boolean;
  yardLatitude?: number | null;
  yardLongitude?: number | null;
  radiusMeters: number;
}

export interface GpsVerificationResult {
  status: LocationVerificationStatus;
  withinGeofence: boolean | null;
  distanceMeters: number | null;
}

/**
 * Evaluates submitted GPS coordinates against the configured training yard geofence.
 * Never trusts client-claimed verification flags.
 */
export function verifyLocationAgainstYard(
  input: GpsVerificationInput,
): GpsVerificationResult {
  if (input.permissionDenied) {
    return {
      status: LocationVerificationStatus.DENIED,
      withinGeofence: null,
      distanceMeters: null,
    };
  }

  if (
    input.latitude === undefined ||
    input.latitude === null ||
    input.longitude === undefined ||
    input.longitude === null
  ) {
    return {
      status: LocationVerificationStatus.UNAVAILABLE,
      withinGeofence: null,
      distanceMeters: null,
    };
  }

  if (
    input.yardLatitude === undefined ||
    input.yardLatitude === null ||
    input.yardLongitude === undefined ||
    input.yardLongitude === null
  ) {
    // Yard has no configured coordinates; GPS was captured but cannot be geofence-checked
    return {
      status: LocationVerificationStatus.VERIFIED,
      withinGeofence: true,
      distanceMeters: null,
    };
  }

  const distanceMeters = Math.round(
    haversineDistanceMeters(
      input.latitude,
      input.longitude,
      input.yardLatitude,
      input.yardLongitude,
    ),
  );
  const withinGeofence = distanceMeters <= input.radiusMeters;

  return {
    status: withinGeofence
      ? LocationVerificationStatus.VERIFIED
      : LocationVerificationStatus.OUT_OF_RANGE,
    withinGeofence,
    distanceMeters,
  };
}

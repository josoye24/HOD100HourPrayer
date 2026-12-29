export const CHURCH_LAT = 6.6217482
export const CHURCH_LNG = 3.3459773
export const GEOFENCE_RADIUS_M = 80

const EARTH_RADIUS_M = 6_371_000

export interface LocationFix {
  latitude: number
  longitude: number
  accuracy: number
  timestamp: number
  distanceM: number
  withinGeofence: boolean
}

export function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function distanceFromChurch(latitude: number, longitude: number): number {
  return haversineMeters(latitude, longitude, CHURCH_LAT, CHURCH_LNG)
}

export function isWithinChurchGeofence(latitude: number, longitude: number): boolean {
  return distanceFromChurch(latitude, longitude) <= GEOFENCE_RADIUS_M
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator
}

function toFix(position: GeolocationPosition): LocationFix {
  const distanceM = distanceFromChurch(position.coords.latitude, position.coords.longitude)
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    timestamp: position.timestamp,
    distanceM,
    withinGeofence: distanceM <= GEOFENCE_RADIUS_M,
  }
}

function readPosition(options: PositionOptions): Promise<LocationFix> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(toFix(position)),
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new Error('PERMISSION_DENIED'))
          return
        }
        if (error.code === error.POSITION_UNAVAILABLE) {
          reject(new Error('Location unavailable. Turn on GPS, then try again.'))
          return
        }
        reject(new Error('Could not get your location. Please try again.'))
      },
      options,
    )
  })
}

export async function getLocationOnce(): Promise<LocationFix> {
  if (!isGeolocationSupported()) {
    throw new Error('Location is not supported in this browser.')
  }

  try {
    return await readPosition({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15_000,
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'PERMISSION_DENIED') throw error
    return readPosition({
      enableHighAccuracy: false,
      maximumAge: 0,
      timeout: 10_000,
    })
  }
}

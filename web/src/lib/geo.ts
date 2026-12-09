// Where the phone is right now, as precisely as it can tell. Used by check-in: the server decides
// whether that is close enough to the venue. Null when the person said no or the phone cannot tell.
export type Position = { lat: number; lng: number; accuracy: number }

export function getPosition(timeoutMs = 15_000): Promise<Position | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      // A fresh reading (no cached position) with GPS if the phone has it
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    )
  })
}

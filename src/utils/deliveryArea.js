/* Kilometres between two { lat, lng } points, as the crow flies. */
export function distanceKm(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lng - a.lng) * rad) / 2) ** 2

  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/*
 * How far an order's pin is from its restaurant, as { km, outside }, or null
 * when one of the two isn't known. area: { lat, lng, radius_km }, 0 = no limit.
 */
export function orderDistance(order, area) {
  const { customer_lat: lat, customer_lng: lng } = order

  if (!area || typeof lat !== 'number' || typeof lng !== 'number') return null

  const km = distanceKm(area, { lat, lng })

  return { km, outside: area.radius_km > 0 && km > area.radius_km }
}

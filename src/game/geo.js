// Coordenadas geográficas do mundo (latitude e longitude) — usadas no mapa e no aviso do satélite.
// O centro do mapa fica em 12,5°S 38,5°O; 1 m no mundo = 1 m de verdade (1° de latitude ≈ 111,3 km).
const LAT0 = -12.5, LON0 = -38.5, M_LAT = 111320, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
export function geo(x, z) { return { lat: LAT0 - z / M_LAT, lon: LON0 + x / M_LON }; }
export function fmtLat(lat, d = 4) { return `${Math.abs(lat).toFixed(d).replace('.', ',')}°${lat < 0 ? 'S' : 'N'}`; }
export function fmtLon(lon, d = 4) { return `${Math.abs(lon).toFixed(d).replace('.', ',')}°${lon < 0 ? 'O' : 'L'}`; }
export function fmtGeo(x, z, d = 4) { const g = geo(x, z); return `${fmtLat(g.lat, d)} ${fmtLon(g.lon, d)}`; }

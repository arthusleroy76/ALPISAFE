/** Deux projections des organismes publics ramenées en latitude et longitude (WGS 84, à un ou deux mètres près). */
export type LatLng = { lat: number; lng: number };

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** EPSG:25832 : Mercator transverse, fuseau 32, ellipsoïde GRS 80 (formules en série de Snyder). */
export function fromUtm32(x: number, y: number): LatLng {
  const [a, f, k0] = [6378137, 1 / 298.257222101, 0.9996];
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = y / k0 / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const phi = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const [sin, cos, tan] = [Math.sin(phi), Math.cos(phi), Math.tan(phi)];
  const [c, t] = [ep2 * cos ** 2, tan ** 2];
  const n = a / Math.sqrt(1 - e2 * sin ** 2);
  const r = (a * (1 - e2)) / (1 - e2 * sin ** 2) ** 1.5;
  const d = (x - 500000) / (n * k0);
  const lat = phi - ((n * tan) / r) * (d ** 2 / 2 - ((5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep2) * d ** 4) / 24
    + ((61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep2 - 3 * c ** 2) * d ** 6) / 720);
  const lng = (d - ((1 + 2 * t + c) * d ** 3) / 6 + ((5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep2 + 24 * t ** 2) * d ** 5) / 120) / cos;
  return { lat: degrees(lat), lng: 9 + degrees(lng) };
}

/** EPSG:2056 : formules approchées publiées par swisstopo (précision d'environ un mètre). */
export function fromLv95(east: number, north: number): LatLng {
  const [y, x] = [(east - 2600000) / 1e6, (north - 1200000) / 1e6];
  const lng = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x ** 2 - 0.0436 * y ** 3;
  const lat = 16.9023892 + 3.238272 * x - 0.270978 * y ** 2 - 0.002528 * x ** 2 - 0.0447 * y ** 2 * x - 0.014 * x ** 3;
  return { lat: (lat * 100) / 36, lng: (lng * 100) / 36 };
}

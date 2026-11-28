/** Anel externo do município num GeoJSON de um só polígono: lista de [lon, lat]. */
export const anelDoLimite = (geojson) => geojson.features[0].geometry.coordinates[0];

/** O ponto está dentro do anel? (regra do raio: conta quantas bordas ele cruza) */
export function dentro(lat, lon, anel) {
  let sim = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [x1, y1] = anel[i];
    const [x2, y2] = anel[j];
    if ((y1 > lat) !== (y2 > lat) && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) sim = !sim;
  }
  return sim;
}

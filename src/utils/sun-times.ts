/**
 * 日出日落时刻（太阳高度角 -0.833°，含大气折射与日面半径）。
 * 公式来自 suncalc（MIT）的精简版，只保留 sunrise / sunset。
 * 主站 DaylightTheme 与后台外观切换共用，保证「自动」含义一致。
 */

export interface SunTimesResult {
  sunrise: number | null;
  sunset: number | null;
  polar: 'day' | 'night' | null;
}

export function sunTimes(date: Date, latitude: number, longitude: number): SunTimesResult {
  const rad = Math.PI / 180;
  const dayMs = 86400000;
  const J1970 = 2440588;
  const J2000 = 2451545;
  const e = rad * 23.4397;

  const toJulian = (d: Date) => d.valueOf() / dayMs - 0.5 + J1970;
  const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * dayMs);
  const toDays = (d: Date) => toJulian(d) - J2000;

  const solarMeanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d);
  const eclipticLongitude = (M: number) => {
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const P = rad * 102.9372;
    return M + C + P + Math.PI;
  };
  const declination = (L: number) => Math.asin(Math.sin(e) * Math.sin(L));

  const J0 = 0.0009;
  const lw = rad * -longitude;
  const phi = rad * latitude;
  const d = toDays(date);
  const n = Math.round(d - J0 - lw / (2 * Math.PI));
  const ds = J0 + (0 + lw) / (2 * Math.PI) + n;
  const M = solarMeanAnomaly(ds);
  const L = eclipticLongitude(M);
  const dec = declination(L);
  const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);

  const h0 = rad * -0.833;
  const cosW = (Math.sin(h0) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (!Number.isFinite(cosW) || cosW > 1 || cosW < -1) {
    // 极昼或极夜：用固定边界兜底
    const noon = fromJulian(Jnoon).valueOf();
    return cosW > 1
      ? { sunrise: null, sunset: null, polar: 'night' }
      : { sunrise: noon - 6 * 3600000, sunset: noon + 6 * 3600000, polar: 'day' };
  }

  const w = Math.acos(cosW);
  const a = J0 + (w + lw) / (2 * Math.PI) + n;
  const Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const Jrise = Jnoon - (Jset - Jnoon);

  return { sunrise: fromJulian(Jrise).valueOf(), sunset: fromJulian(Jset).valueOf(), polar: null };
}

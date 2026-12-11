import { useCallback, useEffect, useState } from 'react';

const COQUIMBO_LAT = -29.95;
const COQUIMBO_LON = -71.45;

function degToCardinal(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return '—';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  return dirs[Math.round(((deg % 360) / 22.5)) % 16];
}

function getLastYearDateStr(isoDateTime) {
  const base = isoDateTime ? new Date(isoDateTime) : new Date();
  const prev = new Date(base.getTime() - 365 * 24 * 60 * 60 * 1000);
  const y = prev.getFullYear();
  const m = String(prev.getMonth() + 1).padStart(2, '0');
  const d = String(prev.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function useLiveOceanData() {
  const [data, setData] = useState({
    loading: true,
    error: null,
    seaTemp: null,
    lastYearTemp: null,
    sstAnomaly: null,
    currentSpeedKmh: null,
    currentSpeedMs: null,
    currentDirDeg: null,
    currentCardinal: '—',
    waveHeight: null,
    windSpeed: null,
    windGusts: null,
    windDirDeg: null,
    windCardinal: '—',
    updatedAt: null,
    series7d: [],
    series48h: [],
  });

  const fetchLive = useCallback(async () => {
    setData((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const lastYearDate = getLastYearDateStr();

      const marineUrl =
        `https://marine-api.open-meteo.com/v1/marine?latitude=${COQUIMBO_LAT}&longitude=${COQUIMBO_LON}` +
        `&current=sea_surface_temperature,ocean_current_velocity,ocean_current_direction,wave_height` +
        `&hourly=sea_surface_temperature,ocean_current_velocity,wave_height&past_days=6&forecast_days=1&timezone=America%2FSantiago`;

      const weatherUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${COQUIMBO_LAT}&longitude=${COQUIMBO_LON}` +
        `&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m` +
        `&hourly=wind_speed_10m&past_days=6&forecast_days=1&wind_speed_unit=kmh&timezone=America%2FSantiago`;

      const lastYearUrl =
        `https://marine-api.open-meteo.com/v1/marine?latitude=${COQUIMBO_LAT}&longitude=${COQUIMBO_LON}` +
        `&hourly=sea_surface_temperature&start_date=${lastYearDate}&end_date=${lastYearDate}&timezone=America%2FSantiago`;

      const [marineRes, weatherRes, lastYearRes] = await Promise.all([
        fetch(marineUrl),
        fetch(weatherUrl),
        fetch(lastYearUrl).catch(() => null),
      ]);

      if (!marineRes.ok || !weatherRes.ok) {
        throw new Error('No se pudo conectar con Open-Meteo');
      }

      const [marine, weather, lastYearJson] = await Promise.all([
        marineRes.json(),
        weatherRes.json(),
        lastYearRes && lastYearRes.ok ? lastYearRes.json() : Promise.resolve(null),
      ]);

      const mc = marine.current || {};
      const wc = weather.current || {};

      const currentSst = mc.sea_surface_temperature !== undefined ? +mc.sea_surface_temperature.toFixed(1) : null;

      // Match the same hour from 1 year ago
      let lastYearTemp = null;
      const lyTemps = lastYearJson?.hourly?.sea_surface_temperature;
      if (Array.isArray(lyTemps) && lyTemps.length > 0) {
        const currentHour = mc.time ? Number(mc.time.slice(11, 13)) : new Date().getHours();
        const val = lyTemps[Math.min(currentHour, lyTemps.length - 1)] ?? lyTemps.find((v) => v != null);
        if (val != null) lastYearTemp = +Number(val).toFixed(1);
      }

      const sstAnomaly =
        currentSst !== null && lastYearTemp !== null ? +(currentSst - lastYearTemp).toFixed(1) : null;

      const currentKmh = mc.ocean_current_velocity ?? null;
      const currentMs = currentKmh !== null ? +(currentKmh / 3.6).toFixed(2) : null;

      const hTimes = marine.hourly?.time || [];
      const hSst = marine.hourly?.sea_surface_temperature || [];
      const hCur = marine.hourly?.ocean_current_velocity || [];
      const hWind = weather.hourly?.wind_speed_10m || [];

      const byDay = {};
      for (let i = 0; i < hTimes.length; i++) {
        const day = hTimes[i].slice(0, 10);
        if (!byDay[day]) byDay[day] = { sst: [], cur: [], wind: [] };
        if (hSst[i] != null) byDay[day].sst.push(hSst[i]);
        if (hCur[i] != null) byDay[day].cur.push(hCur[i]);
        if (hWind[i] != null) byDay[day].wind.push(hWind[i]);
      }

      const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      const series7d = Object.entries(byDay)
        .slice(-7)
        .map(([day, vals]) => {
          const [, m, d] = day.split('-');
          return {
            label: `${d}/${m}`,
            sst: +avg(vals.sst).toFixed(1),
            currentKmh: +avg(vals.cur).toFixed(2),
            windKmh: +avg(vals.wind).toFixed(1),
          };
        });

      const nowIso = (mc.time || new Date().toISOString()).slice(0, 13);
      let endIdx = hTimes.findIndex((t) => t.startsWith(nowIso));
      if (endIdx === -1) endIdx = hTimes.length - 1;
      const startIdx = Math.max(0, endIdx - 42);
      const series48h = [];
      for (let i = startIdx; i <= endIdx; i += 6) {
        const tStr = hTimes[i] || '';
        const hh = tStr.slice(11, 16);
        const dd = tStr.slice(8, 10);
        series48h.push({
          label: `${dd}d ${hh}`,
          sst: +(hSst[i] ?? 0).toFixed(1),
          currentKmh: +(hCur[i] ?? 0).toFixed(2),
          windKmh: +(hWind[i] ?? 0).toFixed(1),
        });
      }

      setData({
        loading: false,
        error: null,
        seaTemp: currentSst,
        lastYearTemp,
        sstAnomaly,
        currentSpeedKmh: currentKmh !== null ? +currentKmh.toFixed(2) : null,
        currentSpeedMs: currentMs,
        currentDirDeg: mc.ocean_current_direction ?? null,
        currentCardinal: degToCardinal(mc.ocean_current_direction),
        waveHeight: mc.wave_height !== undefined ? +mc.wave_height.toFixed(2) : null,
        windSpeed: wc.wind_speed_10m !== undefined ? +wc.wind_speed_10m.toFixed(1) : null,
        windGusts: wc.wind_gusts_10m !== undefined ? +wc.wind_gusts_10m.toFixed(1) : null,
        windDirDeg: wc.wind_direction_10m ?? null,
        windCardinal: degToCardinal(wc.wind_direction_10m),
        updatedAt: mc.time || wc.time || new Date().toISOString(),
        series7d,
        series48h,
      });
    } catch (err) {
      setData((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Error al obtener datos en vivo',
      }));
    }
  }, []);

  useEffect(() => {
    fetchLive();
    const timer = setInterval(fetchLive, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchLive]);

  return { ...data, refresh: fetchLive };
}

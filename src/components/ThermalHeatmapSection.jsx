import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, MapPin, Play, Pause, Plus, Trash2, Info, X, Compass } from 'lucide-react';

// IV Región de Coquimbo center & zoom (Punta de Choros -29.2° to Los Vilos -32.1°)
const MAP_CENTER = { lat: -30.55, lon: -71.55, zoom: 7 };

function latLonToXY(lat, lon, width, height) {
  const scale = 256 * Math.pow(2, MAP_CENTER.zoom);
  const project = (la, lo) => {
    const x = ((lo + 180) / 360) * scale;
    const sinLat = Math.sin((la * Math.PI) / 180);
    const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
    return { x, y };
  };
  const c = project(MAP_CENTER.lat, MAP_CENTER.lon);
  const p = project(lat, lon);
  return {
    x: width / 2 + (p.x - c.x),
    y: height / 2 + (p.y - c.y),
  };
}

// 2025 vs 2026 baseline + 10-year statistical projection (2027–2036)
function computeSSTForYear(year, liveSeaTemp, lastYearTemp) {
  const base2026 = liveSeaTemp !== null ? liveSeaTemp : 16.8;
  const base2025 = lastYearTemp !== null ? lastYearTemp : +(base2026 - 0.4).toFixed(1);

  if (year === 2025) {
    return {
      sst: +base2025.toFixed(2),
      note:
        lastYearTemp !== null
          ? `Registro histórico 2025 (${base2025.toFixed(1)} °C) para la misma fecha en la Región de Coquimbo.`
          : `Referencia 2025 (${base2025.toFixed(1)} °C) en el Sistema de Humboldt.`,
    };
  }

  if (year === 2026) {
    return {
      sst: +base2026.toFixed(2),
      note:
        liveSeaTemp !== null
          ? `Lectura en vivo 2026 (${base2026.toFixed(1)} °C) en la Región de Coquimbo.`
          : `Base actual 2026 (${base2026.toFixed(1)} °C) en la Región de Coquimbo.`,
    };
  }

  // 10-year projection (2027–2036): regional warming (+0.045 °C/yr) + multi-year ENSO cycle
  const dt = year - 2026;
  const trend = dt * 0.048;
  const ensoPulse = Math.sin(dt * 0.95) * 0.16;
  const projected = +(base2026 + trend + ensoPulse).toFixed(2);

  let note = `Proyección estadística a ${dt} ${dt === 1 ? 'año' : 'años'} (tendencia regional + ciclo ENOS).`;
  if (ensoPulse > 0.1) {
    note = `Proyección ${year}: posible pulso cálido costero (+${(projected - base2026).toFixed(2)} °C sobre 2026).`;
  } else if (year === 2036) {
    note = `Horizonte a 10 años (2036): proyección acumulada de +${(projected - base2026).toFixed(2)} °C respecto a 2026.`;
  }

  return { sst: projected, note };
}

// Sighting & oceanographic reference points along the IV Región de Coquimbo coast
const SIGHTING_POINTS = [
  {
    id: 'choros',
    name: 'Punta de Choros / Isla Damas',
    lat: -29.25,
    lon: -71.56,
    species: 'Tiburón azulejo · Tiburón zorro',
    bias: -0.4,
    depth: '40–180 m',
    detail: 'Zona de surgencia fría de Humboldt y alta biomasa pelágica; paso frecuente de tiburón azulejo y zorro.',
  },
  {
    id: 'coquimbo',
    name: 'Bahía de Coquimbo',
    lat: -29.95,
    lon: -71.44,
    species: 'Tiburón mako · Tiburón azulejo',
    bias: 0.45,
    depth: '25–120 m',
    detail: 'Aguas templadas costeras frente a Coquimbo y La Serena; registros artesanales de marrajo (mako) y azulejo.',
  },
  {
    id: 'tongoy',
    name: 'Bahía de Tongoy / Guanaqueros',
    lat: -30.25,
    lon: -71.55,
    species: 'Tiburón mako · Tiburón blanco (ocasional)',
    bias: 0.65,
    depth: '15–95 m',
    detail: 'Bahía somera con retención térmica; en pulsos cálidos atrae depredadores pelágicos hacia la costa.',
  },
  {
    id: 'limari',
    name: 'Desembocadura Limarí / Talinay',
    lat: -30.73,
    lon: -71.75,
    species: 'Tiburón zorro · Tiburón azulejo',
    bias: -0.1,
    depth: '80–300 m',
    detail: 'Frente oceánico de Talinay con fuerte gradiente térmico y corriente hacia el norte.',
  },
  {
    id: 'losvilos',
    name: 'Los Vilos / Pichidangui',
    lat: -31.92,
    lon: -71.6,
    species: 'Tiburón blanco · Tiburón mako',
    bias: 0.25,
    depth: '30–160 m',
    detail: 'Sector sur de la IV Región con tránsito pelágico hacia aguas centrales de Chile.',
  },
];

// Oceanographic colormap: deep navy -> cyan -> yellow -> orange -> crimson
const COLOR_STOPS = [
  [0.0, [8, 36, 98]],
  [0.24, [18, 108, 182]],
  [0.45, [56, 182, 214]],
  [0.62, [246, 204, 68]],
  [0.8, [242, 107, 29]],
  [1.0, [178, 14, 14]],
];

function sampleThermalRamp(norm) {
  const n = Math.max(0, Math.min(1, norm));
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const [t0, c0] = COLOR_STOPS[i];
    const [t1, c1] = COLOR_STOPS[i + 1];
    if (n >= t0 && n <= t1) {
      const f = (n - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return COLOR_STOPS[COLOR_STOPS.length - 1][1];
}

// Approximate coastline longitude at a given latitude in IV Región (to mask land vs ocean)
function coastLonAtLat(lat) {
  return -71.36 - (lat + 30.0) * 0.08 + Math.sin(lat * 4.5) * 0.06;
}

export default function ThermalHeatmapSection({ ocean }) {
  const [year, setYear] = useState(2026);
  const [playing, setPlaying] = useState(false);
  const [addMode, setAddMode] = useState(false);
  const [customPoints, setCustomPoints] = useState([]);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showCurrents, setShowCurrents] = useState(true);
  const [activeSighting, setActiveSighting] = useState(SIGHTING_POINTS[1]);

  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const offscreenRef = useRef(null);

  const prediction = useMemo(
    () => computeSSTForYear(year, ocean.seaTemp, ocean.lastYearTemp),
    [year, ocean.seaTemp, ocean.lastYearTemp]
  );

  const sst2025 = useMemo(
    () => computeSSTForYear(2025, ocean.seaTemp, ocean.lastYearTemp).sst,
    [ocean.seaTemp, ocean.lastYearTemp]
  );
  const sst2026 = useMemo(
    () => computeSSTForYear(2026, ocean.seaTemp, ocean.lastYearTemp).sst,
    [ocean.seaTemp, ocean.lastYearTemp]
  );

  const deltaVs2025 = +(prediction.sst - sst2025).toFixed(2);
  const diff2026vs2025 = +(sst2026 - sst2025).toFixed(2);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setYear((prev) => (prev >= 2036 ? 2025 : prev + 1));
    }, 480);
    return () => clearInterval(id);
  }, [playing]);

  // Render smooth continuous SST heatmap + animated Humboldt current streamlines
  useEffect(() => {
    let rafId;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const off = offscreenRef.current;

    const render = (timeMs) => {
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (canvas && wrap) {
        const w = wrap.clientWidth || 680;
        const h = wrap.clientHeight || 420;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);

        const t = timeMs * 0.0014;

        if (showHeatmap) {
          const gw = 150;
          const gh = Math.max(85, Math.round((150 * h) / w));
          if (off.width !== gw || off.height !== gh) {
            off.width = gw;
            off.height = gh;
          }
          const octx = off.getContext('2d');
          const img = octx.createImageData(gw, gh);
          const data = img.data;

          const hotspots = [
            ...SIGHTING_POINTS.map((p) => {
              const xy = latLonToXY(p.lat, p.lon, gw, gh);
              return { x: xy.x, y: xy.y, bias: p.bias, rad: 34 };
            }),
            ...customPoints.map((cp) => ({
              x: cp.x * gw,
              y: cp.y * gh,
              bias: 0.9,
              rad: 28,
            })),
          ];

          const coastXAtY = (gy) => {
            const lat = MAP_CENTER.lat + ((gh / 2 - gy) / gh) * 3.4;
            const cLon = coastLonAtLat(lat);
            return latLonToXY(lat, cLon, gw, gh).x;
          };

          for (let gy = 0; gy < gh; gy++) {
            const cxCoast = coastXAtY(gy);
            for (let gx = 0; gx < gw; gx++) {
              const idx = (gy * gw + gx) * 4;
              const distFromCoast = cxCoast - gx;
              if (distFromCoast < -6) {
                data[idx + 3] = 0;
                continue;
              }

              const wave =
                Math.sin(gx * 0.09 + t * 0.65) * 0.24 +
                Math.cos(gy * 0.11 - t * 0.5) * 0.22 +
                Math.sin((gx + gy) * 0.06 + t * 0.35) * 0.18;

              const coastalWarm = Math.exp(-Math.pow(Math.max(0, distFromCoast) / 48, 1.5)) * 0.55;
              let localSst = prediction.sst + coastalWarm + wave * 0.45 - Math.max(0, distFromCoast) * 0.012;

              for (let k = 0; k < hotspots.length; k++) {
                const hs = hotspots[k];
                const dx = gx - hs.x;
                const dy = gy - hs.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < hs.rad * hs.rad) {
                  const inf = 1 - Math.sqrt(d2) / hs.rad;
                  localSst += hs.bias * inf * inf;
                }
              }

              const norm = (localSst - 14.9) / 3.9;
              const [r, g, b] = sampleThermalRamp(norm);
              const landFade = distFromCoast < 0 ? Math.max(0, 1 + distFromCoast / 6) : 1;
              const alpha = Math.round(landFade * (135 + Math.max(0, Math.min(1, norm)) * 65));

              data[idx] = r;
              data[idx + 1] = g;
              data[idx + 2] = b;
              data[idx + 3] = alpha;
            }
          }

          octx.putImageData(img, 0, 0);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(off, 0, 0, w, h);
          ctx.restore();
        }

        if (showCurrents) {
          const lanes = [-71.85, -72.18, -72.52, -72.88];
          ctx.save();
          ctx.lineWidth = 1.4;
          lanes.forEach((baseLon, li) => {
            ctx.beginPath();
            const pts = [];
            for (let s = 0; s <= 18; s++) {
              const lat = -32.15 + (s / 18) * 3.1;
              const lon = baseLon + Math.sin(lat * 2.2 + li) * 0.14;
              const xy = latLonToXY(lat, lon, w, h);
              pts.push(xy);
              if (s === 0) ctx.moveTo(xy.x, xy.y);
              else ctx.lineTo(xy.x, xy.y);
            }
            ctx.strokeStyle = 'rgba(232, 248, 255, 0.42)';
            ctx.setLineDash([8, 8]);
            ctx.lineDashOffset = t * 28;
            ctx.stroke();

            const prog = ((t * 0.18 + li * 0.25) % 1) * (pts.length - 2);
            const i0 = Math.floor(prog);
            const f = prog - i0;
            const pA = pts[i0];
            const pB = pts[i0 + 1];
            const ax = pA.x + (pB.x - pA.x) * f;
            const ay = pA.y + (pB.y - pA.y) * f;
            const ang = Math.atan2(pB.y - pA.y, pB.x - pA.x);

            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(240, 252, 255, 0.88)';
            ctx.beginPath();
            ctx.moveTo(ax + Math.cos(ang) * 7, ay + Math.sin(ang) * 7);
            ctx.lineTo(ax + Math.cos(ang + 2.4) * 5, ay + Math.sin(ang + 2.4) * 5);
            ctx.lineTo(ax + Math.cos(ang - 2.4) * 5, ay + Math.sin(ang - 2.4) * 5);
            ctx.closePath();
            ctx.fill();
          });
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [prediction.sst, customPoints, showHeatmap, showCurrents]);

  const handleCanvasClick = (e) => {
    if (!addMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setCustomPoints((prev) => [...prev, { x, y }]);
  };

  const pinPositions = useMemo(() => {
    const w = 1000;
    const h = 620;
    return SIGHTING_POINTS.map((p) => {
      const xy = latLonToXY(p.lat, p.lon, w, h);
      return {
        ...p,
        leftPct: (xy.x / w) * 100,
        topPct: (xy.y / h) * 100,
      };
    });
  }, []);

  const habitatImpact =
    prediction.sst >= 17.4
      ? 'Mayor incursión costera de tiburón mako y azulejo frente a Coquimbo y Tongoy.'
      : prediction.sst <= 16.0
      ? 'Predominio de surgencia fría de Humboldt desde Punta de Choros a Los Vilos.'
      : 'Condición templada equilibrada para especies pelágicas en la IV Región.';

  return (
    <section className="panel heatmap-section">
      <div className="section-head">
        <div>
          <div className="eyebrow">MAPA DE CALOR MARINO · IV REGIÓN DE COQUIMBO (2025–2036)</div>
          <h2>Comparativa 2025 vs 2026 y proyección a 10 años</h2>
          <p>
            Degradado térmico sobre la IV Región con líneas de la Corriente de Humboldt, avistamientos interactivos y proyección 2026–2036.
          </p>
        </div>
        <div className="heatmap-actions">
          <button
            className={`control-toggle ${showHeatmap ? 'active' : ''}`}
            onClick={() => setShowHeatmap((v) => !v)}
          >
            <Flame size={14} /> {showHeatmap ? 'Heatmap' : 'Sin calor'}
          </button>
          <button
            className={`control-toggle ${showCurrents ? 'active' : ''}`}
            onClick={() => setShowCurrents((v) => !v)}
          >
            <Compass size={14} /> Corrientes
          </button>
          <button
            className={`control-toggle ${addMode ? 'active' : ''}`}
            onClick={() => setAddMode((v) => !v)}
            title="Haz clic o toca el mapa para agregar puntos de calor"
          >
            <Plus size={14} /> {addMode ? 'Tocando…' : 'Crear punto'}
          </button>
          {customPoints.length > 0 && (
            <button
              className="control-toggle"
              onClick={() => setCustomPoints([])}
              title="Limpiar puntos personalizados"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="heatmap-grid">
        <div className="gmap-wrap" ref={wrapRef}>
          <iframe
            title="Mapa satelital IV Región de Coquimbo - Google Maps"
            className="gmap-iframe locked"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://maps.google.com/maps?q=${MAP_CENTER.lat},${MAP_CENTER.lon}&t=k&z=${MAP_CENTER.zoom}&output=embed`}
          />
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className={`heatmap-canvas ${addMode ? 'clickable' : ''}`}
          />

          {pinPositions.map((pt) => (
            <button
              key={pt.id}
              type="button"
              className={`sighting-pin ${activeSighting?.id === pt.id ? 'selected' : ''}`}
              style={{ left: `${pt.leftPct}%`, top: `${pt.topPct}%` }}
              onClick={() => setActiveSighting(pt)}
              title={pt.name}
            >
              <span className="pin-pulse" />
              <span className="pin-dot" />
            </button>
          ))}

          {activeSighting && (
            <div className="sighting-popup">
              <div className="popup-head">
                <strong>
                  <MapPin size={12} /> {activeSighting.name}
                </strong>
                <button type="button" onClick={() => setActiveSighting(null)} aria-label="Cerrar">
                  <X size={13} />
                </button>
              </div>
              <div className="popup-species">{activeSighting.species}</div>
              <div className="popup-metrics">
                <span>TSM local: <b>{(prediction.sst + activeSighting.bias).toFixed(1)} °C</b></span>
                <span>Prof.: <b>{activeSighting.depth}</b></span>
              </div>
              <p>{activeSighting.detail}</p>
            </div>
          )}

          <div className="gmap-badge">
            <MapPin size={13} /> IV Región · {year === 2026 ? '2026 (EN VIVO)' : year === 2025 ? '2025 (BASE)' : `PROY. ${year}`}
          </div>
          <div className="heat-scale">
            <span>15 °C</span>
            <i />
            <span>19 °C</span>
          </div>
        </div>

        <div className="heat-controls-panel">
          <div className="heat-readout">
            <div>
              <span className="fact-label">AÑO SELECCIONADO</span>
              <div className="heat-year">{year}</div>
            </div>
            <div>
              <span className="fact-label">{year === 2026 ? 'TSM EN VIVO' : year === 2025 ? 'TSM 2025' : 'TSM PROYECTADA'}</span>
              <div className="heat-temp">
                {prediction.sst.toFixed(1)} <small>°C</small>
              </div>
            </div>
          </div>

          <div className={`heat-delta ${deltaVs2025 >= 0 ? 'warm' : 'cool'}`}>
            {deltaVs2025 >= 0 ? '+' : ''}
            {deltaVs2025.toFixed(2)} °C respecto a 2025 ({sst2025.toFixed(1)} °C) · 2025 vs 2026: {diff2026vs2025 >= 0 ? '+' : ''}
            {diff2026vs2025.toFixed(2)} °C
          </div>

          <div className="timeline-box">
            <div className="timeline-head">
              <span>2025 VS 2026 + PREDICCIÓN 10 AÑOS (2025–2036)</span>
              <button className="play-mini" onClick={() => setPlaying((p) => !p)}>
                {playing ? <Pause size={12} /> : <Play size={12} />} {playing ? 'Pausar' : 'Animar'}
              </button>
            </div>
            <input
              type="range"
              min="2025"
              max="2036"
              step="1"
              value={year}
              onChange={(e) => {
                setPlaying(false);
                setYear(Number(e.target.value));
              }}
              className="year-slider"
            />
            <div className="year-ticks">
              {[2025, 2026, 2028, 2030, 2033, 2036].map((y) => (
                <button
                  key={y}
                  className={year === y ? 'active' : ''}
                  onClick={() => {
                    setPlaying(false);
                    setYear(y);
                  }}
                >
                  {y === 2026 ? '2026 Hoy' : y}
                </button>
              ))}
            </div>
          </div>

          <div className="heat-insight">
            <div className="fact-label">CONTEXTO TÉRMICO</div>
            <p>{prediction.note}</p>
            <div className="fact-label">IMPACTO EN HÁBITAT PELÁGICO</div>
            <p>{habitatImpact}</p>
          </div>

          <p className="chart-note">
            <Info size={14} /> Toca cualquier marcador blanco en el litoral para ver el pop-up de avistamientos, profundidad y temperatura local.
          </p>
        </div>
      </div>
    </section>
  );
}

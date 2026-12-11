import React, { useMemo, useState } from 'react';
import {
  Activity,
  Waves,
  Fish,
  Thermometer,
  Wind,
  Navigation,
  RotateCcw,
  Play,
  Pause,
  Info,
  ChevronRight,
  RefreshCw,
  Ruler,
  User,
  Images,
} from 'lucide-react';
import { species } from './data/species';
import OceanScene from './components/OceanScene';
import ThermalHeatmapSection from './components/ThermalHeatmapSection';
import GalleryModal from './components/GalleryModal';
import { useLiveOceanData } from './hooks/useLiveOceanData';

function OceanographicChart({ ocean }) {
  const [range48h, setRange48h] = useState(false);
  const data = range48h ? ocean.series48h : ocean.series7d;

  const maxWind = Math.max(40, ...data.map((d) => d.windKmh || 0));

  return (
    <section className="panel chart-panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">MONITOREO OCEANOGRÁFICO EN VIVO · BAHÍA DE COQUIMBO</div>
          <h2>Condiciones marinas reales (Open-Meteo)</h2>
          <p>
            Serie real de viento superficial, temperatura superficial del mar (TSM) y velocidad de corriente en 29.95°S, 71.45°O
          </p>
        </div>
        <div className="segmented">
          <button className={!range48h ? 'active' : ''} onClick={() => setRange48h(false)}>
            Últimos 7 días
          </button>
          <button className={range48h ? 'active' : ''} onClick={() => setRange48h(true)}>
            Últimas 48 h
          </button>
        </div>
      </div>

      <div className="chart-legend">
        <span>
          <i className="dot aqua" /> Viento (km/h)
        </span>
        <span>
          <i className="dot amber" /> Temp. agua (°C, escala 10–25 °C)
        </span>
        <span>
          <i className="dot coral" /> Corriente marina (km/h, escala 0–4 km/h)
        </span>
      </div>

      {data.length === 0 ? (
        <div className="chart-empty">
          {ocean.loading ? 'Consultando datos oceanográficos en vivo…' : 'Sin datos disponibles en este momento.'}
        </div>
      ) : (
        <div className="chart">
          <div className="y-labels">
            <span>{Math.round(maxWind)}</span>
            <span>{Math.round(maxWind * 0.75)}</span>
            <span>{Math.round(maxWind * 0.5)}</span>
            <span>{Math.round(maxWind * 0.25)}</span>
            <span>0</span>
          </div>
          <div className="plot">
            {[0, 1, 2, 3, 4].map((n) => (
              <div className="gridline" key={n} />
            ))}
            <div className="bars">
              {data.map((d, idx) => (
                <div
                  className="bar-wrap"
                  key={`${d.label}-${idx}`}
                  title={`Viento: ${d.windKmh} km/h · TSM: ${d.sst} °C · Corriente: ${d.currentKmh} km/h`}
                >
                  <div
                    className="bar"
                    style={{ height: `${Math.min(100, Math.max(4, (d.windKmh / maxWind) * 100))}%` }}
                  />
                  <span>{d.label}</span>
                </div>
              ))}
            </div>
            <svg className="chart-lines" viewBox={`0 0 ${data.length * 60} 100`} preserveAspectRatio="none">
              <polyline
                points={data
                  .map((d, i) => {
                    const y = 100 - Math.max(0, Math.min(100, ((d.sst - 10) / 15) * 100));
                    return `${i * 60 + 30},${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#f0b36c"
                strokeWidth="2.4"
                vectorEffect="non-scaling-stroke"
              />
              {data.map((d, i) => {
                const y = 100 - Math.max(0, Math.min(100, ((d.sst - 10) / 15) * 100));
                return <circle key={`sst-${i}`} cx={i * 60 + 30} cy={y} r="3.5" fill="#f0b36c" />;
              })}
              <polyline
                points={data
                  .map((d, i) => {
                    const y = 100 - Math.max(0, Math.min(100, (d.currentKmh / 4) * 100));
                    return `${i * 60 + 30},${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#ef806f"
                strokeDasharray="5 4"
                strokeWidth="2.2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
      )}

      <p className="chart-note">
        <Info size={15} /> Datos meteorológicos y oceanográficos en tiempo real obtenidos directamente desde Open-Meteo Marine & Weather API para las costas de Coquimbo, Chile.
      </p>
    </section>
  );
}

export default function App() {
  const [selected, setSelected] = useState('blanco');
  const [stage, setStage] = useState('adulta');
  const [swimming, setSwimming] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [showDiver, setShowDiver] = useState(true);
  const [showRuler, setShowRuler] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const ocean = useLiveOceanData();

  const current = useMemo(() => species.find((s) => s.id === selected) || species[0], [selected]);

  const effectiveSpec = useMemo(() => {
    const stageData = current.stages?.[stage] || current.stages?.adulta;
    if (!stageData) return current;
    const adultLen = current.stages.adulta.lengthMeters;
    const adultSceneLen = current.sceneLen;
    const rawSceneLen = (stageData.lengthMeters / adultLen) * adultSceneLen;
    const zoomBoost = rawSceneLen < 1.35 ? Math.min(2.0, 1.35 / rawSceneLen) : 1.0;
    const effectiveSceneLen = +(rawSceneLen * zoomBoost).toFixed(3);
    return {
      ...current,
      lengthMeters: stageData.lengthMeters,
      length: stageData.lengthLabel,
      sceneLen: effectiveSceneLen,
      stageKey: stage,
      stageData,
      stageScale: effectiveSceneLen / adultSceneLen,
      girthFactor: stageData.girthFactor || 1.0,
    };
  }, [current, stage]);

  const formattedTime = ocean.updatedAt
    ? new Date(ocean.updatedAt).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
    : '—';

  const anomalyText =
    ocean.sstAnomaly !== null
      ? `${ocean.sstAnomaly >= 0 ? '+' : ''}${ocean.sstAnomaly.toFixed(1)} °C vs. 2025`
      : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark">
            <Waves size={21} />
          </span>
          <span>
            <b>PELAGIC</b>
            <small>OCEAN SPECIES ATLAS</small>
          </span>
        </a>
        <div className="top-location">
          <span className="live-dot" /> TELEMETRÍA EN VIVO <i /> REGIÓN DE COQUIMBO ({formattedTime})
        </div>
        <button className="refresh-btn" onClick={ocean.refresh} disabled={ocean.loading} title="Actualizar datos en vivo">
          <RefreshCw size={13} className={ocean.loading ? 'spin' : ''} />{' '}
          {ocean.loading ? 'ACTUALIZANDO…' : 'ACTUALIZAR EN VIVO'}
        </button>
      </header>

      <main id="top" className="container">
        <section className="hero">
          <div>
            <div className="eyebrow">ATLAS DIGITAL · PACÍFICO SURORIENTAL</div>
            <h1>
              Gigantes del <em>océano.</em>
            </h1>
            <p>
              Explora la morfología y escala real de especies de tiburones presentes en aguas chilenas junto con condiciones oceanográficas medidas en vivo frente a Coquimbo.
            </p>
          </div>
          <div className="hero-stamp">
            <span>CHILE</span>
            <b>29°S</b>
            <small>COQUIMBO</small>
          </div>
        </section>

        <section className="stats-grid">
          <article className="stat">
            <span>
              <Thermometer size={16} /> TEMPERATURA DEL AGUA (EN VIVO)
            </span>
            <b>
              {ocean.seaTemp !== null ? ocean.seaTemp : '—'} <small>°C</small>
              {anomalyText && (
                <em className={`anomaly-pill ${ocean.sstAnomaly >= 0 ? 'warm' : 'cool'}`}>
                  {anomalyText}
                </em>
              )}
            </b>
            <p>
              {ocean.error
                ? 'Error al consultar API'
                : ocean.lastYearTemp !== null
                ? `Mismo día 2025: ${ocean.lastYearTemp} °C · Humboldt`
                : 'TSM superficial · Sistema de Humboldt'}
            </p>
          </article>

          <article className="stat">
            <span>
              <Wind size={16} /> VIENTO EN VIVO (10 M)
            </span>
            <b>
              {ocean.windSpeed !== null ? ocean.windSpeed : '—'} <small>km/h</small>
            </b>
            <p>
              Dir. {ocean.windCardinal} {ocean.windDirDeg !== null ? `(${ocean.windDirDeg}°)` : ''} · Rachas{' '}
              {ocean.windGusts !== null ? `${ocean.windGusts} km/h` : '—'}
            </p>
          </article>

          <article className="stat">
            <span>
              <Navigation size={16} /> FUERZA DE LA CORRIENTE (EN VIVO)
            </span>
            <b>
              {ocean.currentSpeedMs !== null ? ocean.currentSpeedMs : '—'} <small>m/s</small>
            </b>
            <p>
              {ocean.currentSpeedKmh !== null ? `${ocean.currentSpeedKmh} km/h` : '—'} · Dir. {ocean.currentCardinal} · Ola{' '}
              {ocean.waveHeight !== null ? `${ocean.waveHeight} m` : '—'}
            </p>
          </article>

          <article className="stat">
            <span>
              <Fish size={16} /> ESPECIES EN EL VISOR
            </span>
            <b>04</b>
            <p>Escala real comparada con buzo (1,70 m)</p>
          </article>
        </section>

        <section className="viewer-layout">
          <div className="viewer panel">
            <div className="section-head viewer-head">
              <div>
                <div className="eyebrow">LABORATORIO MORFOLÓGICO Y CATÁLOGO / 01</div>
                <h2>Explorador 3D y catálogo de especies</h2>
                <p>Selecciona una especie del catálogo para inspeccionar su modelo · Arrastra para rotar</p>
              </div>
              <span className="render-tag">
                <i /> WEBGL / PBR + CAUSTICS
              </span>
            </div>

            <div className="species-catalog-selector" role="tablist" aria-label="Catálogo y selector de especies 3D">
              {species.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={selected === s.id}
                  onClick={() => setSelected(s.id)}
                  className={`catalog-selector-card ${selected === s.id ? 'selected' : ''}`}
                >
                  <div className="catalog-selector-top">
                    <span>0{i + 1}</span>
                    <span>{s.length}</span>
                  </div>
                  <div className={`silhouette compact ${s.id}`}>
                    <svg viewBox="0 0 240 90" aria-hidden="true">
                      <path d="M12 48 C42 26 84 31 119 39 L146 13 L153 40 C179 41 198 43 217 46 L231 25 L225 48 L232 68 L216 52 C184 57 159 59 122 56 L91 76 L98 55 C64 59 34 57 12 48Z" />
                    </svg>
                  </div>
                  <strong>{s.name}</strong>
                  <i>{s.scientific}</i>
                </button>
              ))}
            </div>

            <div className="stage-selector-bar">
              <div className="stage-label">
                <span>ETAPA DE CRECIMIENTO</span>
                <small>{effectiveSpec.stageData?.note}</small>
              </div>
              <div className="segmented stage-segmented" role="group" aria-label="Selector de tamaño por etapa">
                {[
                  { key: 'pequena', title: 'Pequeña (Cría)' },
                  { key: 'mediana', title: 'Mediana (Juvenil)' },
                  { key: 'adulta', title: 'Adulta' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={stage === opt.key ? 'active' : ''}
                    onClick={() => setStage(opt.key)}
                  >
                    {opt.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="scene-wrap" style={{ background: current.environment?.cssBackdrop }}>
              <OceanScene
                spec={effectiveSpec}
                swimming={swimming}
                speed={speed}
                showDiver={showDiver}
                showRuler={showRuler}
              />
              <div className="scene-caption">
                <div>
                  <small>{current.environment?.biomeName?.toUpperCase() || 'ESPECIE SELECCIONADA'}</small>
                  <b>
                    {current.scientific} · {effectiveSpec.stageData?.label || 'Adulta'}
                  </b>
                </div>
                <div className="length">
                  LONGITUD ({effectiveSpec.stageData?.shortLabel?.toUpperCase() || 'ADULTA'}) <b>{effectiveSpec.length}</b>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="scene-gallery-btn"
                title="Abrir carrusel de fotos reales de la especie"
              >
                {current.gallery?.[0]?.url ? (
                  <img
                    src={current.gallery[0].url}
                    alt={`Vista previa de ${current.name}`}
                    className="scene-gallery-thumb"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="scene-gallery-fallback">
                    <Images size={18} />
                  </span>
                )}
                <span className="scene-gallery-text">
                  <strong>
                    <Images size={14} /> VER IMÁGENES
                  </strong>
                  <small>{current.gallery?.length || 0} fotos reales</small>
                </span>
              </button>
              <div className="scene-hint">3D · ARRASTRA PARA EXAMINAR</div>
            </div>

            <div className="viewer-controls">
              <button onClick={() => setSwimming((v) => !v)} className="control-main">
                {swimming ? <Pause size={15} /> : <Play size={15} />}{' '}
                {swimming ? 'Pausar nado' : 'Reanudar nado'}
              </button>
              <button
                onClick={() => setShowDiver((v) => !v)}
                className={`control-toggle ${showDiver ? 'active' : ''}`}
                title="Mostrar u ocultar buzo nadando de 1,70 m"
              >
                <User size={14} /> Buzo 1,7 m
              </button>
              <button
                onClick={() => setShowRuler((v) => !v)}
                className={`control-toggle ${showRuler ? 'active' : ''}`}
                title="Mostrar u ocultar regla de largo y ancho en metros"
              >
                <Ruler size={14} /> Regla (m)
              </button>
              <label className="speed-control">
                VELOCIDAD{' '}
                <input
                  type="range"
                  min="0.3"
                  max="2.2"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                />
                <b>{speed.toFixed(1)}×</b>
              </label>
              <button
                className="icon-button"
                title="Restablecer velocidad"
                onClick={() => setSpeed(1)}
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>

          <aside className="panel species-info">
            <div className="eyebrow">
              FICHA TAXONÓMICA / 0{species.findIndex((s) => s.id === selected) + 1}
            </div>
            <div className="species-number">
              0{species.findIndex((s) => s.id === selected) + 1}
              <span> / 04</span>
            </div>
            <div className="species-group">{current.group}</div>
            <h2>{current.name}</h2>
            <div className="latin">{current.scientific}</div>
            <div className="rule" />
            <div className="fact-row">
              <div>
                <div className="fact-label">LONGITUD ({effectiveSpec.stageData?.shortLabel?.toUpperCase() || 'ADULTA'})</div>
                <div className="fact-value">{effectiveSpec.length}</div>
              </div>
              <div>
                <div className="fact-label">RANGO TÉRMICO</div>
                <div className="fact-value">{current.tempRange}</div>
              </div>
            </div>
            <p className="species-description">{current.description}</p>
            <div className="fact-label">RASGOS MORFOLÓGICOS</div>
            <ul className="trait-list">
              {current.traits.map((t) => (
                <li key={t}>
                  <ChevronRight size={14} />
                  {t}
                </li>
              ))}
            </ul>
            <div className="model-note">
              <Activity size={15} />
              <span>
                Estado global UICN: <b>{current.iucn}</b>. Tallas por etapa basadas en FishBase, FAO, NOAA y UICN.
              </span>
            </div>
          </aside>
        </section>

        <OceanographicChart ocean={ocean} />
        <ThermalHeatmapSection ocean={ocean} />

        <GalleryModal species={current} open={galleryOpen} onClose={() => setGalleryOpen(false)} />

        <footer>
          <span>PELAGIC / OCEAN SPECIES ATLAS</span>
          <span>Telemetría en vivo (Open-Meteo) · Región de Coquimbo, Chile</span>
        </footer>
      </main>
    </div>
  );
}

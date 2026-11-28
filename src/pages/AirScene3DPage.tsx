import React, {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowLeft, ChevronDown, ChevronUp, RotateCcw} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {
  CameraPreset,
  InspectedSubject,
  UrbanAirSceneController,
} from '@/src/three/UrbanAirScene';

const SUBJECT_INFO: Record<Exclude<InspectedSubject, null>, {title: string; detail: string}> = {
  tower: {
    title: 'Urban Air Monitoring Tower',
    detail:
      'Optical PM2.5/PM10 intake louvers, solar telemetry canopy, and wind anemometer synced to Open-Meteo wind speed.',
  },
  building: {
    title: 'Low-Emission Residential Block',
    detail:
      'Vegetated rooftop terrace, solar panels, and sealed window glazing help shield indoor spaces during smog spikes.',
  },
  shuttle: {
    title: 'Electric Transit Shuttle',
    detail:
      'Zero-tailpipe shared transit replaces private single-occupancy trips to cut urban NO₂ and exhaust particulates.',
  },
};

export const AirScene3DPage: React.FC = () => {
  const {profile, airQuality, weather} = useApp();
  const navigate = useNavigate();

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<UrbanAirSceneController | null>(null);

  const liveAqi = airQuality?.usAqi !== null && airQuality ? Math.round(airQuality.usAqi) : 110;
  const liveWind =
    weather?.windSpeed !== null && weather ? Number(weather.windSpeed.toFixed(1)) : 6.5;

  const [simAqi, setSimAqi] = useState<number>(liveAqi);
  const [simWind, setSimWind] = useState<number>(liveWind);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [dockOpen, setDockOpen] = useState(true);
  const [inspected, setInspected] = useState<InspectedSubject>(null);
  const [contextLost, setContextLost] = useState(false);

  // Sync live Open-Meteo data when first loaded
  useEffect(() => {
    setSimAqi(liveAqi);
    setSimWind(liveWind);
  }, [liveAqi, liveWind]);

  // Mount Three.js scene once in stable container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new UrbanAirSceneController(
      mount,
      {aqi: liveAqi, windSpeedKmh: liveWind},
      {
        onInspect: (subject) => setInspected(subject),
        onContextEvent: (lost) => setContextLost(lost),
      },
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push slider updates to running 3D scene without recreating canvas
  useEffect(() => {
    controllerRef.current?.updateSimulation({aqi: simAqi, windSpeedKmh: simWind});
  }, [simAqi, simWind]);

  // Keyboard shortcut H to toggle control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    controllerRef.current?.setCameraPreset(next);
  };

  const handleResetToLive = () => {
    setSimAqi(liveAqi);
    setSimWind(liveWind);
    handlePreset('overview');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#dbece7] select-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Top-Left Compact Semantic Title Bar */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-3 rounded-xl px-3.5 py-2 bg-white/95 border border-slate-200 shadow-sm max-w-[calc(100vw-2rem)]">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          aria-label="Back to dashboard"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <div className="font-display text-sm font-bold text-slate-900 truncate">
            3D Air Dispersion · {profile.city}
          </div>
          <div className="text-xs text-slate-600 font-mono-num truncate">
            US AQI {simAqi} · Wind {simWind.toFixed(1)} km/h
          </div>
        </div>
      </div>

      {/* Raycast Inspection Readout */}
      {inspected && (
        <div className="absolute top-20 left-4 z-10 max-w-xs rounded-xl bg-white/95 border border-slate-200 p-3.5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-display text-xs font-bold text-[#0F5E4D]">
              {SUBJECT_INFO[inspected].title}
            </h2>
            <button
              type="button"
              onClick={() => setInspected(null)}
              className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer px-1"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            {SUBJECT_INFO[inspected].detail}
          </p>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/80 p-6 text-center text-white">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display text-lg font-bold">3D Context Paused</h2>
            <p className="text-xs text-slate-300">
              WebGL context was interrupted by the browser. Return to the dashboard or reload to
              restore the 3D scene.
            </p>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-20 transition-transform duration-200 w-[min(860px,94vw)] ${
          dockOpen ? 'bottom-4 translate-y-0' : 'bottom-4 translate-y-[calc(100%-36px)]'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-t-xl bg-white/95 border border-b-0 border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>
        </div>

        <div className="rounded-2xl bg-white/95 border border-slate-200 shadow-lg p-3.5 sm:px-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 items-center">
            <label className="flex flex-col gap-1">
              <span className="flex justify-between text-xs font-medium text-slate-700">
                <span>Simulated / Live US AQI</span>
                <span className="font-mono-num text-[#0F5E4D] font-semibold">{simAqi}</span>
              </span>
              <input
                type="range"
                min={15}
                max={350}
                value={simAqi}
                onChange={(e) => setSimAqi(Number(e.target.value))}
                className="w-full accent-[#0F5E4D] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="flex justify-between text-xs font-medium text-slate-700">
                <span>Wind Dispersion Speed</span>
                <span className="font-mono-num text-[#0284C7] font-semibold">
                  {simWind.toFixed(1)} km/h
                </span>
              </span>
              <input
                type="range"
                min={0.5}
                max={30}
                step={0.5}
                value={simWind}
                onChange={(e) => setSimWind(Number(e.target.value))}
                className="w-full accent-[#0284C7] cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {id: 'overview', label: 'Overview'},
                  {id: 'tower', label: 'Sensor Tower'},
                  {id: 'transit', label: 'Electric Shuttle'},
                  {id: 'aerial', label: 'Aerial'},
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handlePreset(cam.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    preset === cam.id
                      ? 'bg-[#0F5E4D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetToLive}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sync Live Data</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, {useState} from 'react';
import {LocateFixed, MapPin, Search} from 'lucide-react';
import {reverseLookupCityLabel, searchCities} from '@/src/lib/openMeteo';
import {CitySearchResult} from '@/src/types';

interface CitySelectorProps {
  currentCity: string;
  onSelect: (loc: {city: string; latitude: number; longitude: number}) => void;
}

const QUICK_CITIES: Array<{city: string; latitude: number; longitude: number}> = [
  {city: 'New Delhi, India', latitude: 28.6139, longitude: 77.209},
  {city: 'Mumbai, India', latitude: 19.076, longitude: 72.8777},
  {city: 'Bengaluru, India', latitude: 12.9716, longitude: 77.5946},
  {city: 'Kolkata, India', latitude: 22.5726, longitude: 88.3639},
  {city: 'London, UK', latitude: 51.5074, longitude: -0.1278},
  {city: 'Los Angeles, USA', latitude: 34.0522, longitude: -118.2437},
];

export const CitySelector: React.FC<CitySelectorProps> = ({currentCity, onSelect}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters to search a city.');
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const found = await searchCities(trimmed);
      setResults(found);
      if (found.length === 0) {
        setError(`No matching cities found for "${trimmed}". Try a nearby major city.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `City lookup failed (${err.message}). Select a preset city or check connection.`
          : 'City lookup failed. Please try again.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handleGeolocate = () => {
    if (!('geolocation' in navigator)) {
      setError('Browser geolocation is unavailable on this device. Search your city manually.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const label = await reverseLookupCityLabel(lat, lon);
        onSelect({city: label, latitude: lat, longitude: lon});
        setLocating(false);
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError('Location permission denied. Please search or pick your city manually below.');
        } else {
          setError('Unable to detect your location automatically. Please select a city below.');
        }
      },
      {enableHighAccuracy: false, timeout: 8000},
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={handleGeolocate}
          disabled={locating}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-teal-200 bg-teal-50/70 text-[#0F5E4D] text-sm font-medium hover:bg-teal-100/70 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <LocateFixed className="w-4 h-4 shrink-0" />
          <span>{locating ? 'Detecting location…' : 'Use current location'}</span>
        </button>

        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search city (current: ${currentCity})`}
              aria-label="Search city"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="min-h-[44px] px-4 rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {searching ? 'Searching…' : 'Find'}
          </button>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900"
        >
          {error}
        </div>
      )}

      {results.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
          {results.map((item) => {
            const label = [item.name, item.admin1, item.country].filter(Boolean).join(', ');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect({
                    city: `${item.name}${item.country ? `, ${item.country}` : ''}`,
                    latitude: item.latitude,
                    longitude: item.longitude,
                  });
                  setResults([]);
                  setQuery('');
                }}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-sm text-slate-800">
                  <MapPin className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>{label}</span>
                </span>
                <span className="text-xs font-mono-num text-slate-400 shrink-0 ml-2">
                  {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {QUICK_CITIES.map((preset) => {
          const selected = currentCity.toLowerCase().includes(preset.city.split(',')[0].toLowerCase());
          return (
            <button
              key={preset.city}
              type="button"
              onClick={() => onSelect(preset)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                selected
                  ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300 hover:text-slate-900'
              }`}
            >
              {preset.city}
            </button>
          );
        })}
      </div>
    </div>
  );
};

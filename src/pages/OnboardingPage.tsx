import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Check, Wind} from 'lucide-react';
import {CitySelector} from '@/src/components/CitySelector';
import {useApp} from '@/src/context/AppContext';
import {CommuteMethod, Concern, Language, Lifestyle} from '@/src/types';

const LIFESTYLES: Array<{value: Lifestyle; label: string}> = [
  {value: 'student', label: 'Student'},
  {value: 'working_professional', label: 'Working professional'},
  {value: 'family', label: 'Family with children'},
  {value: 'senior_citizen', label: 'Senior citizen'},
  {value: 'other', label: 'Other'},
];

const COMMUTES: Array<{value: CommuteMethod; label: string}> = [
  {value: 'walking', label: 'Walking'},
  {value: 'cycling', label: 'Cycling'},
  {value: 'public_transport', label: 'Public transport'},
  {value: 'two_wheeler', label: 'Two-wheeler'},
  {value: 'car', label: 'Car'},
  {value: 'work_from_home', label: 'Work from home'},
];

const CONCERNS: Array<{value: Concern; label: string}> = [
  {value: 'outdoor_pollution', label: 'Outdoor pollution'},
  {value: 'indoor_dust', label: 'Indoor dust'},
  {value: 'smoke', label: 'Smoke & burning'},
  {value: 'allergies', label: 'Allergies & asthma'},
  {value: 'general_awareness', label: 'General awareness'},
];

export const OnboardingPage: React.FC = () => {
  const {profile, updateProfile, auth, startGuestMode} = useApp();
  const navigate = useNavigate();

  const [city, setCity] = useState(profile.city);
  const [latitude, setLatitude] = useState(profile.latitude);
  const [longitude, setLongitude] = useState(profile.longitude);
  const [householdSize, setHouseholdSize] = useState(profile.householdSize);
  const [lifestyle, setLifestyle] = useState<Lifestyle>(profile.lifestyle);
  const [commuteMethod, setCommuteMethod] = useState<CommuteMethod>(profile.commuteMethod);
  const [concerns, setConcerns] = useState<Concern[]>(profile.concerns);
  const [language, setLanguage] = useState<Language>(profile.language);
  const [saving, setSaving] = useState(false);

  const toggleConcern = (c: Concern) => {
    setConcerns((prev) => {
      if (prev.includes(c)) {
        return prev.length > 1 ? prev.filter((item) => item !== c) : prev;
      }
      return [...prev, c];
    });
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    if (auth.mode === 'none') {
      startGuestMode();
    }
    await updateProfile({
      city,
      latitude,
      longitude,
      householdSize,
      lifestyle,
      commuteMethod,
      concerns,
      language,
      onboardingCompleted: true,
    });
    setSaving(false);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F6FAF8] px-4 py-8 sm:py-12">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#0F5E4D] text-white flex items-center justify-center">
            <Wind className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Personalize BreatheBetter
            </h1>
            <p className="text-sm text-slate-600">
              Tell us your city and daily routine—no sensitive personal details needed.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleFinish}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 space-y-7 shadow-xs"
        >
          {/* 1. Location */}
          <section className="space-y-2.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              01. Your city or location
            </h2>
            <p className="text-xs text-slate-500">
              Selected: <strong className="text-slate-800">{city}</strong> ({latitude.toFixed(2)},{' '}
              {longitude.toFixed(2)})
            </p>
            <CitySelector
              currentCity={city}
              onSelect={(loc) => {
                setCity(loc.city);
                setLatitude(loc.latitude);
                setLongitude(loc.longitude);
              }}
            />
          </section>

          {/* 2. Household & Language */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-slate-100">
            <div>
              <label
                htmlFor="household-size"
                className="block font-display text-sm font-semibold text-slate-900 mb-2"
              >
                02. Household size
              </label>
              <select
                id="household-size"
                value={householdSize}
                onChange={(e) => setHouseholdSize(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'person' : 'people'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block font-display text-sm font-semibold text-slate-900 mb-2">
                03. Preferred language
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {id: 'en', label: 'English'},
                    {id: 'hi', label: 'हिन्दी (Hindi)'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLanguage(opt.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                      language === opt.id
                        ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Lifestyle */}
          <section className="pt-5 border-t border-slate-100 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">04. Lifestyle</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LIFESTYLES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setLifestyle(item.value)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium border text-left transition-colors cursor-pointer ${
                    lifestyle === item.value
                      ? 'bg-[#E6F4F0] text-[#0F5E4D] border-[#0F5E4D]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          {/* 4. Typical Commute */}
          <section className="pt-5 border-t border-slate-100 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              05. Typical commute
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COMMUTES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setCommuteMethod(item.value)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium border text-left transition-colors cursor-pointer ${
                    commuteMethod === item.value
                      ? 'bg-[#E6F4F0] text-[#0F5E4D] border-[#0F5E4D]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          {/* 5. Main Concerns */}
          <section className="pt-5 border-t border-slate-100 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              06. Main concerns (select one or more)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CONCERNS.map((item) => {
                const active = concerns.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggleConcern(item.value)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium border flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E6F4F0] text-[#0F5E4D] border-[#0F5E4D]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto min-h-[48px] px-8 rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving preferences…' : 'Save and open dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

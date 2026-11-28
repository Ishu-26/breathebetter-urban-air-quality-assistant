import React, {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {LogOut, Trash2} from 'lucide-react';
import {PWAInstallButton} from '@/src/components/AppShell';
import {CitySelector} from '@/src/components/CitySelector';
import {useApp} from '@/src/context/AppContext';
import {AqiStandard, CommuteMethod, Language, Lifestyle} from '@/src/types';

export const ProfilePage: React.FC = () => {
  const {profile, updateProfile, auth, logout, clearLocalData, supabaseEnabled} = useApp();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [householdSize, setHouseholdSize] = useState(profile.householdSize);
  const [lifestyle, setLifestyle] = useState<Lifestyle>(profile.lifestyle);
  const [commuteMethod, setCommuteMethod] = useState<CommuteMethod>(profile.commuteMethod);
  const [language, setLanguage] = useState<Language>(profile.language);
  const [aqiStandard, setAqiStandard] = useState<AqiStandard>(profile.aqiStandard);
  const [notifications, setNotifications] = useState(profile.notifications);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      displayName: displayName.trim() || 'User',
      householdSize,
      lifestyle,
      commuteMethod,
      language,
      aqiStandard,
      notifications,
    });
    setSavedMessage('Preferences saved and applied across the app.');
    setTimeout(() => setSavedMessage(null), 3500);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleClearData = () => {
    clearLocalData();
    setConfirmClear(false);
    navigate('/');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Profile &amp; Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          {auth.mode === 'authenticated'
            ? `Signed in as ${auth.email ?? 'Supabase user'}`
            : 'Guest mode · stored locally on this device'}
        </p>
      </div>

      {/* Location Switcher */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900">Active city</h2>
          <span className="text-xs font-mono-num text-slate-500">
            {profile.city} ({profile.latitude.toFixed(2)}, {profile.longitude.toFixed(2)})
          </span>
        </div>
        <CitySelector
          currentCity={profile.city}
          onSelect={(loc) => updateProfile(loc)}
        />
      </section>

      {/* Profile Preferences Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
      >
        <h2 className="font-display text-base font-semibold text-slate-900">
          Household &amp; routine preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Display name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
          </div>

          <div>
            <label htmlFor="prof-hh" className="block text-xs font-medium text-slate-700 mb-1.5">
              Household size
            </label>
            <select
              id="prof-hh"
              value={householdSize}
              onChange={(e) => setHouseholdSize(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'person' : 'people'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prof-life" className="block text-xs font-medium text-slate-700 mb-1.5">
              Lifestyle
            </label>
            <select
              id="prof-life"
              value={lifestyle}
              onChange={(e) => setLifestyle(e.target.value as Lifestyle)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="student">Student</option>
              <option value="working_professional">Working professional</option>
              <option value="family">Family with children</option>
              <option value="senior_citizen">Senior citizen</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-commute" className="block text-xs font-medium text-slate-700 mb-1.5">
              Commute preference
            </label>
            <select
              id="prof-commute"
              value={commuteMethod}
              onChange={(e) => setCommuteMethod(e.target.value as CommuteMethod)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="walking">Walking</option>
              <option value="cycling">Cycling</option>
              <option value="public_transport">Public transport</option>
              <option value="two_wheeler">Two-wheeler</option>
              <option value="car">Car</option>
              <option value="work_from_home">Work from home</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-lang" className="block text-xs font-medium text-slate-700 mb-1.5">
              Language
            </label>
            <select
              id="prof-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-aqi" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default AQI display standard
            </label>
            <select
              id="prof-aqi"
              value={aqiStandard}
              onChange={(e) => setAqiStandard(e.target.value as AqiStandard)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="us_aqi">US AQI (Open-Meteo)</option>
              <option value="indian_naqi">Indian NAQI (CPCB formula)</option>
            </select>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700">Alert &amp; reminder preferences</div>
          {(
            [
              {key: 'highAqiAlert', label: 'Highlight high-AQI warnings on dashboard'},
              {key: 'ventilationWindow', label: 'Show best daily window-ventilation timing'},
              {key: 'dailyPlanReminder', label: 'Daily routine checklist prompt'},
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-3 min-h-[40px] cursor-pointer text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={notifications[item.key]}
                onChange={(e) =>
                  setNotifications((prev) => ({
                    ...prev,
                    [item.key]: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-[#0F5E4D] rounded"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        {savedMessage && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
            {savedMessage}
          </div>
        )}

        <button
          type="submit"
          className="min-h-[44px] px-6 rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors cursor-pointer"
        >
          Save preferences
        </button>
      </form>

      {/* Install & Account Actions */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          App &amp; account management
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton compact />

          {auth.mode !== 'authenticated' && supabaseEnabled && (
            <Link
              to="/auth"
              className="inline-flex items-center min-h-[44px] px-4 rounded-xl border border-teal-200 bg-teal-50 text-[#0F5E4D] text-sm font-medium hover:bg-teal-100"
            >
              Sign in for cloud sync
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{auth.mode === 'authenticated' ? 'Log out' : 'Exit guest session'}</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear locally stored data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearData}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

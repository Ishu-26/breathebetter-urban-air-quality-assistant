import React, {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {ArrowRight, CalendarCheck2, Leaf, ShieldCheck, Wind} from 'lucide-react';
import {PWAInstallButton} from '@/src/components/AppShell';
import {useApp} from '@/src/context/AppContext';

export const LandingPage: React.FC = () => {
  const {startGuestMode, profile} = useApp();
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);

  const handleGuestStart = () => {
    startGuestMode();
    navigate(profile.onboardingCompleted ? '/dashboard' : '/onboarding');
  };

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-slate-900 flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <Link
            to="/"
            className="font-display font-bold text-lg text-[#0F5E4D] whitespace-nowrap shrink-0"
          >
            BreatheBetter
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#sources" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Data Sources
            </a>
            <Link to="/auth" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Sign in
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleGuestStart}
              className="min-h-[40px] px-4 rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open App
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#0D9488]">
                Open-Meteo live AQI · Personalized urban routines · Free &amp; open-source
              </p>
              <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
                Navigate winter smog with clear, science-grounded daily guidance
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                BreatheBetter translates live Open-Meteo pollutant readings and weather forecasts
                into practical indoor air tips, safer commute schedules, and transparent emissions
                tracking for your household.
              </p>

              <div className="mt-7 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleGuestStart}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Continue as guest</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <Link
                  to="/auth"
                  className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Sign in or create account
                </Link>
              </div>

              <div className="mt-6 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                <span>No credit card or paid API required</span>
                <span aria-hidden="true">·</span>
                <span>English &amp; Hindi support</span>
                <span aria-hidden="true">·</span>
                <span>Installable Android PWA</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              {!imgError ? (
                <div className="w-full rounded-2xl overflow-hidden bg-[#E5EFEA] border border-slate-200/80 shadow-sm min-h-[240px]">
                  <img
                    src="/src/assets/images/landing_urban_air_1795871800900.jpg"
                    alt="Sunlit green apartment balcony overlooking an urban park"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover aspect-video lg:aspect-auto"
                  />
                </div>
              ) : (
                <div className="w-full rounded-2xl bg-gradient-to-br from-[#0F5E4D] to-[#0D9488] p-8 text-white flex flex-col justify-between min-h-[260px]">
                  <Wind className="w-10 h-10 opacity-90" />
                  <div>
                    <div className="font-display text-2xl font-bold">Clean Air Decisions</div>
                    <p className="mt-2 text-sm text-teal-50">
                      Real-time Open-Meteo particulate monitoring paired with practical indoor and
                      commute routines.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Feature Overview */}
        <section
          id="features"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200/80"
        >
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Built for everyday protection and lower emissions
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80">
              <div className="w-10 h-10 rounded-xl bg-[#E6F4F0] text-[#0F5E4D] flex items-center justify-center">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display font-semibold text-base text-slate-900">
                Personalized Daily Plans
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Morning, commute, afternoon, indoor, and evening steps tailored to live AQI,
                wind dispersion, and your household schedule.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/80">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display font-semibold text-base text-slate-900">
                Honest Indoor Air Guidance
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Zero-cost habits first—wet mopping, smoke elimination, and timed window ventilation—
                clearly separating exposure reduction from emission reduction.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/80">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Leaf className="w-5 h-5" />
              </div>
              <h3 className="mt-4 font-display font-semibold text-base text-slate-900">
                Transparent Impact &amp; Community
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Log transit, carpool, and no-idling habits with documented CO₂e assumptions and
                share privacy-safe neighborhood pollution observations.
              </p>
            </div>
          </div>
        </section>

        {/* Data Transparency */}
        <section
          id="sources"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-slate-200/80"
        >
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Open environmental data &amp; scientific honesty
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
              Live air quality and weather values are fetched directly from Open-Meteo APIs for
              your coordinates. BreatheBetter clearly distinguishes US AQI from CPCB Indian
              National AQI estimates, never fabricates missing pollutant readings, and stays
              functional offline with your previously saved plans.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>BreatheBetter – Urban Air Quality Assistant</span>
          <span>Powered by Open-Meteo Air Quality, Weather &amp; Geocoding APIs</span>
        </div>
      </footer>
    </div>
  );
};

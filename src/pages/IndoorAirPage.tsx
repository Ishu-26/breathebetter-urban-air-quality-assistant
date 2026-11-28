import React from 'react';
import {AlertCircle, ShieldCheck} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {generateIndoorRecommendations} from '@/src/lib/recommendationEngine';
import {IndoorSetup} from '@/src/types';

export const IndoorAirPage: React.FC = () => {
  const {profile, updateProfile, airQuality} = useApp();
  const setup = profile.indoorSetup;

  const updateSetup = (patch: Partial<IndoorSetup>) => {
    updateProfile({
      indoorSetup: {
        ...setup,
        ...patch,
      },
    });
  };

  const recommendations = generateIndoorRecommendations({setup, airQuality});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Indoor Air Quality Guide
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Practical ways to reduce indoor particulate exposure and eliminate indoor pollution
          sources.
        </p>
      </div>

      {/* Equipment & Budget Selector */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Air purifier status
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSetup({hasPurifier: true})}
                className={`min-h-[44px] px-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                  setup.hasPurifier
                    ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Own an air purifier
              </button>
              <button
                type="button"
                onClick={() => updateSetup({hasPurifier: false})}
                className={`min-h-[44px] px-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                  !setup.hasPurifier
                    ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                No air purifier
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Budget preference
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'free', label: 'Free only'},
                  {id: 'limited', label: 'Limited budget'},
                  {id: 'flexible', label: 'Flexible'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateSetup({budget: opt.id})}
                  className={`min-h-[44px] px-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                    setup.budget === opt.id
                      ? 'bg-[#E6F4F0] text-[#0F5E4D] border-[#0F5E4D]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Honesty Callout */}
      <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 flex items-start gap-3 text-xs sm:text-sm text-sky-950">
        <AlertCircle className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold">Exposure reduction vs. emission reduction</p>
          <p>
            Wet mopping, sealing drafts, and HEPA filtration lower <strong>indoor particle exposure</strong>
            ; stopping indoor smoking, incense, and solid-fuel burning eliminates{' '}
            <strong>new emissions</strong>. Houseplants and simple household hacks do not remove
            severe winter smog fast enough to replace source control or sealed rooms.
          </p>
        </div>
      </div>

      {/* Recommendations List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {recommendations.map((rec) => (
          <article
            key={rec.id}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-[#0D9488]">
                  {rec.category === 'emission_reduction'
                    ? 'Reduces emissions'
                    : 'Reduces indoor exposure'}
                </span>
                <span>
                  {rec.cost === 'free'
                    ? 'Free'
                    : rec.cost === 'low_cost'
                      ? 'Low cost'
                      : 'Optional purchase'}
                </span>
              </div>
              <h2 className="mt-2 font-display text-base font-semibold text-slate-900">
                {rec.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{rec.description}</p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-700">
              <ShieldCheck className="w-4 h-4 text-[#0F5E4D] shrink-0" />
              <span>{rec.impactSummary}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

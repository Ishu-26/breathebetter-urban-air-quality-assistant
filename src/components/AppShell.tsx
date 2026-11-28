import React, {useState} from 'react';
import {NavLink, useLocation, useNavigate} from 'react-router-dom';
import {
  Box,
  CalendarCheck2,
  Download,
  Home,
  Leaf,
  MessageSquareText,
  ShieldCheck,
  UserCircle2,
  Users,
  WifiOff,
  Wind,
} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {usePWAInstall} from '@/src/hooks/usePWAInstall';
import {getTranslations} from '@/src/lib/i18n';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F5E4D] text-white font-medium hover:bg-[#0B4A3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm w-full'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSModal(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm w-full'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install App</span>
        </button>

        {showIOSModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Install on iPhone or iPad</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {profile, isOnline, auth, supabaseEnabled} = useApp();
  const t = getTranslations(profile.language);
  const location = useLocation();
  const navigate = useNavigate();

  const primaryTabs = [
    {to: '/dashboard', label: t.nav.home, icon: Home},
    {to: '/assistant', label: t.nav.assistant, icon: MessageSquareText},
    {to: '/daily-plan', label: t.nav.plan, icon: CalendarCheck2},
    {to: '/community', label: t.nav.community, icon: Users},
    {to: '/profile', label: t.nav.profile, icon: UserCircle2},
  ];

  const secondaryLinks = [
    {to: '/indoor-air', label: 'Indoor Air Guide', icon: ShieldCheck},
    {to: '/impact', label: 'Impact Calculator', icon: Leaf},
    {to: '/3d-scene', label: '3D Air Dispersion', icon: Box},
  ];

  const currentPageTitle =
    [...primaryTabs, ...secondaryLinks].find((item) => location.pathname.startsWith(item.to))
      ?.label ?? t.appName;

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200/80 px-4 py-6 justify-between z-30">
        <div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-3 px-3 py-2 text-left w-full rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0F5E4D] text-white flex items-center justify-center shrink-0">
              <Wind className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base text-slate-900 truncate">
                {t.appName}
              </div>
              <div className="text-xs text-slate-500 truncate">{profile.city}</div>
            </div>
          </button>

          <nav aria-label="Primary" className="mt-6 space-y-1">
            {primaryTabs.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({isActive}) =>
                    `flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#E6F4F0] text-[#0F5E4D]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-1">
            <div className="px-3 pb-1 text-xs font-medium text-slate-400">Tools</div>
            {secondaryLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({isActive}) =>
                    `flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#E6F4F0] text-[#0F5E4D]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100">
          <PWAInstallButton />
          <div className="px-2 text-xs text-slate-500 leading-relaxed">
            {auth.mode === 'authenticated'
              ? `Signed in · ${auth.email ?? 'Cloud Sync'}`
              : supabaseEnabled
                ? 'Guest Mode · Local Storage'
                : 'Local Mode · Configure Supabase for cloud sync'}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Mobile Top Bar (compact <=52px to respect 15% sticky height cap) */}
        <header className="lg:hidden sticky top-0 z-30 h-13 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#0F5E4D] text-white flex items-center justify-center shrink-0">
              <Wind className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-sm text-slate-900 truncate">
              {currentPageTitle}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="text-xs font-medium text-[#0F5E4D] px-2.5 py-1.5 rounded-lg bg-[#EEF6F3] max-w-[120px] truncate cursor-pointer"
            >
              {profile.city}
            </button>
          </div>
        </header>

        {/* Connectivity / Mode Notice */}
        {!isOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{t.status.offlineBanner}</span>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-xl mx-auto">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({isActive}) =>
                  `flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors ${
                    isActive ? 'text-[#0F5E4D]' : 'text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                {({isActive}) => (
                  <>
                    <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                    <span className="text-[10px] font-medium tracking-tight mt-1 truncate max-w-full">
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

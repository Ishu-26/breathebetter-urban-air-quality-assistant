# BreatheBetter – Urban Air Quality Assistant

BreatheBetter is a mobile-first Progressive Web App (PWA) built with React, TypeScript, Tailwind CSS, Recharts, and Open-Meteo APIs to help households navigate urban air pollution and winter smog with practical, science-honest guidance.

## Features Implemented

- **Authentication & Onboarding**: Email/password sign up and login via Supabase (when configured), seamless Guest Mode using `localStorage`, and 1-minute onboarding (city/location, household size, lifestyle, commute method, main concerns, English/Hindi).
- **Live Environmental Dashboard**: Real-time Open-Meteo Air Quality (`us_aqi`, `pm2_5`, `pm10`, `nitrogen_dioxide`, `ozone`, 24-hour hourly trend) and Weather (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `weather_code`) with explicit timestamps, caching, offline handling, and separate **US AQI** vs **CPCB Indian NAQI** calculation.
- **Browser Geolocation & City Search**: Automatic browser geolocation with graceful permission-denial fallback and manual search via Open-Meteo Geocoding API.
- **Rule-Based Air Quality Assistant (+ Optional Server-Side AI)**: Deterministic local recommendation engine grounded in live pollutant/weather readings and user profile; optionally enhanced server-side via `/api/assistant` when `GEMINI_API_KEY` is configured.
- **Personalized Daily Routine Planner**: Dynamic 5-part schedule (`Morning`, `Commute`, `Afternoon`, `Indoor Air`, `Evening`) with cost tier, priority, reasoning, and completion tracking.
- **Indoor Air Quality Guide**: Actionable low/zero-cost measures tailored to purifier ownership and budget, explicitly distinguishing indoor exposure reduction from outdoor emission reduction.
- **Environmental Impact Calculator**: Logs public transit, carpool, active travel, no-idling, and smoke-reduction actions with transparent, documented emission-factor assumptions and a 7-day Recharts bar chart.
- **Community Reports**: Privacy-preserving neighborhood air observations with type filtering, acknowledgements, Supabase persistence when configured, and local-only fallback in guest mode.
- **Installable PWA**: Web App Manifest, Workbox offline precaching, `192x192` / `512x512` / maskable icons, and an in-app install prompt.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` if you want to configure Supabase or an optional server-side `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build and run in production mode:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
Visit direct URL: https://breathebetter-urban-air-quality-assistant-15662199194.asia-south1.run.app

## Configuring Supabase (Free Tier)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run `/supabase/schema.sql` to create the `profiles`, `daily_plans`, `impact_logs`, and `community_reports` tables along with Row Level Security policies.
3. Add your project credentials to `.env` (or your hosting provider's environment variables):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```
4. Never place the Supabase `service_role` key in frontend code or `VITE_*` variables.

## Free Hosting Deployment

- **Render / Railway / Cloud Run (Full-stack with optional `/api/assistant`)**:
  - Build command: `npm install && npm run build`
  - Start command: `npm start`
  - Set `NODE_ENV=production` and `PORT=3000` (or provider default).
- **Vercel / Netlify (Frontend + Open-Meteo + Supabase)**:
  - Build command: `npm run build`
  - Output directory: `dist`
  - Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` if using Supabase. (Note: static-only hosts without `server.ts` automatically use the built-in local rule-based assistant engine.)

## Installing as a PWA on Android

1. Open the deployed HTTPS URL in **Google Chrome** on Android.
2. Tap **Install App** in the top bar or profile menu (or open Chrome's three-dot menu and choose **Install app** / **Add to Home screen**).
3. Launch **BreatheBetter** from your Android home screen in standalone mode.

## Genuine Limitations

- **Supabase & Cloud Sync**: Requires manual creation of a free Supabase project and setting `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. Without those variables, the app operates in Guest Mode using browser `localStorage`.
- **Regional Air Model Resolution**: Open-Meteo provides modeled/assimilated regional air quality data rather than street-level IoT monitors, so readings near busy highways may differ from regional averages.
- **Emission Estimates**: CO₂e and tailpipe PM figures in the Impact Calculator are conservative literature-based estimates and cannot measure exact real-world vehicle tailpipe output.

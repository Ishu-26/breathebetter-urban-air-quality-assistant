import {Language} from '@/src/types';

export interface TranslationDict {
  appName: string;
  tagline: string;
  nav: {
    home: string;
    assistant: string;
    plan: string;
    community: string;
    profile: string;
  };
  actions: {
    refresh: string;
    checkAir: string;
    generatePlan: string;
    askAssistant: string;
    improveIndoor: string;
    impactCalc: string;
    save: string;
    continueGuest: string;
    signIn: string;
    signUp: string;
    logout: string;
  };
  dashboard: {
    currentAirQuality: string;
    weatherConditions: string;
    pollutionAlerts: string;
    quickActions: string;
    hourlyForecast: string;
    lastUpdated: string;
    unavailable: string;
    cachedNotice: string;
  };
  status: {
    offlineBanner: string;
    guestBanner: string;
  };
}

const en: TranslationDict = {
  appName: 'BreatheBetter',
  tagline: 'Urban Air Quality Assistant',
  nav: {
    home: 'Home',
    assistant: 'Assistant',
    plan: 'Daily Plan',
    community: 'Community',
    profile: 'Profile',
  },
  actions: {
    refresh: 'Refresh',
    checkAir: 'Refresh air quality',
    generatePlan: 'Generate daily plan',
    askAssistant: 'Ask AI assistant',
    improveIndoor: 'Improve indoor air',
    impactCalc: 'Impact calculator',
    save: 'Save changes',
    continueGuest: 'Continue as guest',
    signIn: 'Sign in',
    signUp: 'Create account',
    logout: 'Log out',
  },
  dashboard: {
    currentAirQuality: 'Current air quality',
    weatherConditions: 'Weather conditions',
    pollutionAlerts: 'Active guidance & alerts',
    quickActions: 'Quick actions',
    hourlyForecast: 'Next 24-hour pollution trend',
    lastUpdated: 'Updated',
    unavailable: 'Environmental data unavailable',
    cachedNotice: 'Showing previously saved reading',
  },
  status: {
    offlineBanner: 'Offline mode — showing saved plans and preferences. Live air data paused.',
    guestBanner: 'Guest mode active — saved locally on this device. Cloud sync requires Supabase setup.',
  },
};

const hi: TranslationDict = {
  appName: 'BreatheBetter',
  tagline: 'शहरी वायु गुणवत्ता सहायक',
  nav: {
    home: 'होम',
    assistant: 'सहायक',
    plan: 'दैनिक योजना',
    community: 'समुदाय',
    profile: 'प्रोफ़ाइल',
  },
  actions: {
    refresh: 'रीफ़्रेश करें',
    checkAir: 'वायु गुणवत्ता जांचें',
    generatePlan: 'दैनिक योजना बनाएं',
    askAssistant: 'सहायक से पूछें',
    improveIndoor: 'घर की हवा सुधारें',
    impactCalc: 'प्रभाव कैलकुलेटर',
    save: 'बदलाव सहेजें',
    continueGuest: 'अतिथि के रूप में जारी रखें',
    signIn: 'लॉग इन करें',
    signUp: 'खाता बनाएं',
    logout: 'लॉग आउट',
  },
  dashboard: {
    currentAirQuality: 'वर्तमान वायु गुणवत्ता',
    weatherConditions: 'मौसम की स्थिति',
    pollutionAlerts: 'सक्रिय सलाह और चेतावनी',
    quickActions: 'त्वरित कार्य',
    hourlyForecast: 'अगले 24 घंटे का प्रदूषण अनुमान',
    lastUpdated: 'अपडेट किया गया',
    unavailable: 'पर्यावरण डेटा उपलब्ध नहीं है',
    cachedNotice: 'पहले सहेजा गया डेटा दिखाया जा रहा है',
  },
  status: {
    offlineBanner: 'ऑफ़लाइन मोड — सहेजी गई योजनाएं दिखाई जा रही हैं। लाइव डेटा रुका हुआ है।',
    guestBanner: 'गेस्ट मोड सक्रिय — डेटा इसी डिवाइस पर सहेजा गया है। क्लाउड सिंक के लिए Supabase आवश्यक है।',
  },
};

export function getTranslations(language: Language): TranslationDict {
  return language === 'hi' ? hi : en;
}

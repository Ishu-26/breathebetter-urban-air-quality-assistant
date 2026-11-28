import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {type Content, GoogleGenAI} from '@google/genai';
import {
  createUserAccount,
  findUserByEmail,
  getUserDailyPlan,
  getUserProfile,
  incrementCommunityReportAck,
  insertCommunityReport,
  insertUserImpactLog,
  listCommunityReports,
  listUserImpactLogs,
  saveUserDailyPlan,
  signSessionToken,
  upsertUserProfile,
  verifyPassword,
  verifySessionToken,
} from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

type FreeChatModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

interface AuthenticatedRequest extends Request {
  authUser?: {id: string; email: string; displayName: string};
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({error: 'Invalid or expired session token.'});
    return;
  }
  req.authUser = user;
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGroundingSources(
  chunks: Array<{web?: {uri?: string; title?: string}}> | undefined,
): Array<{title: string; uri: string}> {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const out: Array<{title: string; uri: string}> = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    out.push({
      title: chunk.web?.title?.trim() || uri,
      uri,
    });
  }
  return out;
}

function stripMarkdownFormatting(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
    .replace(/```/g, '')
    .replace(/^\s*([-*_])\1{2,}\s*$/gm, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
    .replace(/^\s*[*+-]\s+/gm, '• ')
    .replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(^|[\s(])__([^_\n]+)__(?=[\s.,;:)!?]|$)/gm, '$1$2')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s.,;:)!?]|$)/gm, '$1$2')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/`+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '512kb'}));

  app.get('/api/health', (_req, res) => {
    const geminiAvailable = Boolean(getGeminiClient());
    res.json({
      ok: true,
      geminiAvailable,
      databaseAvailable: true,
      timestamp: new Date().toISOString(),
    });
  });

  // --- Built-in SQLite Auth & Persistent User Storage (salted scrypt hashes + HMAC Bearer tokens) ---
  app.post('/api/auth/signup', (req, res) => {
    const body = req.body as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
    };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({error: 'Password must be between 6 and 128 characters.'});
      return;
    }

    if (findUserByEmail(email)) {
      res.status(409).json({error: 'An account with this email already exists. Please sign in.'});
      return;
    }

    const user = createUserAccount({email, password, displayName});
    const token = signSessionToken(user);
    const profile = getUserProfile(user.id);

    res.status(201).json({
      token,
      user,
      profile,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as {
      email?: unknown;
      password?: unknown;
    };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({error: 'Email and password are required.'});
      return;
    }

    const userRecord = findUserByEmail(email);
    if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
      res.status(401).json({error: 'Invalid email or password.'});
      return;
    }

    const user = {
      id: userRecord.id,
      email: userRecord.email,
      displayName: userRecord.displayName,
    };
    const token = signSessionToken(user);
    const profile = getUserProfile(user.id);
    const today = new Date().toISOString().slice(0, 10);
    const dailyPlan = getUserDailyPlan(user.id, today);
    const impactLogs = listUserImpactLogs(user.id);

    res.json({
      token,
      user,
      profile,
      dailyPlan,
      impactLogs,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const profile = getUserProfile(user.id);
    const today = new Date().toISOString().slice(0, 10);
    const dailyPlan = getUserDailyPlan(user.id, today);
    const impactLogs = listUserImpactLogs(user.id);
    res.json({user, profile, dailyPlan, impactLogs});
  });

  app.put('/api/user/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const patch = req.body as Record<string, unknown>;
    const updated = upsertUserProfile(user.id, {
      displayName:
        typeof patch.displayName === 'string' ? patch.displayName.slice(0, 80) : undefined,
      city: typeof patch.city === 'string' ? patch.city.slice(0, 100) : undefined,
      latitude: typeof patch.latitude === 'number' ? patch.latitude : undefined,
      longitude: typeof patch.longitude === 'number' ? patch.longitude : undefined,
      householdSize:
        typeof patch.householdSize === 'number'
          ? Math.max(1, Math.min(20, Math.round(patch.householdSize)))
          : undefined,
      lifestyle: typeof patch.lifestyle === 'string' ? patch.lifestyle : undefined,
      commuteMethod: typeof patch.commuteMethod === 'string' ? patch.commuteMethod : undefined,
      concerns: Array.isArray(patch.concerns) ? (patch.concerns as string[]) : undefined,
      language: patch.language === 'hi' ? 'hi' : patch.language === 'en' ? 'en' : undefined,
      aqiStandard:
        patch.aqiStandard === 'indian_naqi'
          ? 'indian_naqi'
          : patch.aqiStandard === 'us_aqi'
            ? 'us_aqi'
            : undefined,
      notifications:
        patch.notifications && typeof patch.notifications === 'object'
          ? (patch.notifications as {
              highAqiAlert: boolean;
              ventilationWindow: boolean;
              dailyPlanReminder: boolean;
            })
          : undefined,
      indoorSetup:
        patch.indoorSetup && typeof patch.indoorSetup === 'object'
          ? (patch.indoorSetup as {
              hasPurifier: boolean;
              budget: 'free' | 'limited' | 'flexible';
            })
          : undefined,
      onboardingCompleted:
        typeof patch.onboardingCompleted === 'boolean' ? patch.onboardingCompleted : undefined,
    });
    res.json({profile: updated});
  });

  app.put('/api/user/daily-plan', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const plan = req.body as {
      date?: string;
      city?: string;
      aqiAtGeneration?: number | null;
      aqiStandardLabel?: string;
      steps?: unknown[];
      completedIds?: string[];
      generatedAt?: string;
    };
    if (!plan?.date || !Array.isArray(plan.steps)) {
      res.status(400).json({error: 'Invalid daily plan payload.'});
      return;
    }
    saveUserDailyPlan(user.id, {
      date: plan.date,
      city: String(plan.city ?? ''),
      aqiAtGeneration: plan.aqiAtGeneration ?? null,
      aqiStandardLabel: String(plan.aqiStandardLabel ?? 'US AQI'),
      steps: plan.steps,
      completedIds: Array.isArray(plan.completedIds) ? plan.completedIds : [],
      generatedAt: plan.generatedAt ?? new Date().toISOString(),
    });
    res.json({ok: true});
  });

  app.post('/api/user/impact-logs', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as {
      actionType?: unknown;
      distanceKm?: unknown;
      estimatedCo2Kg?: unknown;
      estimatedPmGrams?: unknown;
      notes?: unknown;
      createdAt?: unknown;
    };
    if (typeof body.actionType !== 'string' || typeof body.distanceKm !== 'number') {
      res.status(400).json({error: 'Invalid impact log payload.'});
      return;
    }
    const created = insertUserImpactLog(user.id, {
      actionType: body.actionType,
      distanceKm: Math.max(0, Math.min(500, body.distanceKm)),
      estimatedCo2Kg: typeof body.estimatedCo2Kg === 'number' ? body.estimatedCo2Kg : null,
      estimatedPmGrams: typeof body.estimatedPmGrams === 'number' ? body.estimatedPmGrams : null,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 300) : undefined,
      createdAt:
        typeof body.createdAt === 'string' ? body.createdAt : new Date().toISOString(),
    });
    res.status(201).json({log: created});
  });

  app.get('/api/community-reports', (_req, res) => {
    res.json({reports: listCommunityReports()});
  });

  app.post('/api/community-reports', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as {
      reportType?: unknown;
      description?: unknown;
      approximateLocation?: unknown;
      city?: unknown;
    };
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '';
    const approximateLocation =
      typeof body.approximateLocation === 'string'
        ? body.approximateLocation.trim().slice(0, 120)
        : '';
    const reportType =
      typeof body.reportType === 'string' ? body.reportType.trim() : 'smoke';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 100) : '';

    if (description.length < 5 || approximateLocation.length < 2) {
      res.status(400).json({error: 'Description (5+ chars) and location (2+ chars) are required.'});
      return;
    }

    const report = insertCommunityReport(user.id, {
      reportType,
      description,
      approximateLocation,
      city,
    });
    res.status(201).json({report});
  });

  app.post('/api/community-reports/:id/acknowledge', (req, res) => {
    const reportId = req.params.id?.trim();
    if (!reportId) {
      res.status(400).json({error: 'Report ID is required.'});
      return;
    }
    const acknowledgements = incrementCommunityReportAck(reportId);
    res.json({acknowledgements});
  });

  // Multi-turn Gemini chat endpoint with selectable free-tier models and optional Google Search grounding
  app.post('/api/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        fallback: true,
        reason: 'GEMINI_API_KEY is not configured; using local rule-based assistant.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: Array<{role?: string; text?: string}>;
      mode?: unknown;
      useSearch?: unknown;
      language?: unknown;
      profile?: Record<string, unknown>;
      airQuality?: Record<string, unknown>;
      weather?: Record<string, unknown>;
    };

    const message =
      typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
    if (!message) {
      res.status(400).json({error: 'Message is required.'});
      return;
    }

    const requestedModel: FreeChatModel =
      body.mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
    const useSearch = Boolean(body.useSearch);
    const language = body.language === 'hi' ? 'Hindi' : 'English';

    const historyItems: Content[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (h) =>
              (h.role === 'user' || h.role === 'model') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0,
          )
          .slice(-16)
          .map((h) => ({
            role: h.role as 'user' | 'model',
            parts: [{text: String(h.text).slice(0, 2000)}],
          }))
      : [];

    const contextPayload = {
      profile: body.profile ?? null,
      airQuality: body.airQuality ?? null,
      weather: body.weather ?? null,
    };

    const systemInstruction = `You are BreatheBetter, a practical urban air quality and environmental health assistant.
Respond in ${language}. Keep answers concise, structured, and actionable.
Live verified Open-Meteo & household context:
${JSON.stringify(contextPayload)}

Rules:
1. Only cite AQI, PM2.5, PM10, NO2, ozone, or weather values present in the context above (or clearly cited from Google Search results when Search is active). If a reading is null or missing, state that it is unavailable—never invent sensor readings.
2. Always distinguish between personal exposure reduction (e.g., fitted N95/KN95 masks, sealing windows during smog peaks, wet mopping) and emission reduction (e.g., public transit, avoiding idling, stopping indoor/open burning).
3. Never claim any mask, houseplant, or household step completely eliminates pollution exposure.
4. Prioritize free and low-cost measures adapted to the user's commute and household size.
5. Output format: Write in clean plain text ONLY. Never use Markdown symbols such as **, *, #, ##, ###, backticks (\`), or --- dividers. Use simple line breaks, numbered items (1., 2.), or plain bullet dots (•) instead.`;

    const runChatWithModel = async (targetModel: FreeChatModel, withSearch: boolean) => {
      const chat = ai.chats.create({
        model: targetModel,
        history: historyItems,
        config: {
          systemInstruction,
          ...(withSearch ? {tools: [{googleSearch: {}}]} : {}),
        },
      });
      const response = await chat.sendMessage({message});
      const replyText = stripMarkdownFormatting(response.text ?? '');
      const groundingSources = withSearch
        ? extractGroundingSources(
            response.candidates?.[0]?.groundingMetadata?.groundingChunks as
              | Array<{web?: {uri?: string; title?: string}}>
              | undefined,
          )
        : [];
      return {replyText, groundingSources, model: targetModel, grounded: withSearch};
    };

    try {
      let result: {
        replyText: string;
        groundingSources: Array<{title: string; uri: string}>;
        model: FreeChatModel;
        grounded: boolean;
      };
      let searchNotice: string | undefined;

      try {
        result = await runChatWithModel(requestedModel, useSearch);
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isQuotaErr =
          primaryMsg.includes('429') || primaryMsg.includes('RESOURCE_EXHAUSTED');
        if (!isQuotaErr) {
          throw primaryErr;
        }
        try {
          const secondaryModel: FreeChatModel =
            requestedModel === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : requestedModel;
          result = await runChatWithModel(secondaryModel, useSearch);
        } catch (secondaryErr) {
          const secMsg =
            secondaryErr instanceof Error ? secondaryErr.message : String(secondaryErr);
          const secQuotaErr = secMsg.includes('429') || secMsg.includes('RESOURCE_EXHAUSTED');
          if (useSearch && secQuotaErr) {
            result = await runChatWithModel(requestedModel, false);
            searchNotice =
              'Google Search grounding quota is currently exhausted; answered using live Open-Meteo readings and Gemini without web search.';
          } else {
            throw secondaryErr;
          }
        }
      }

      if (!result.replyText) {
        res.status(502).json({error: 'Gemini returned an empty response.'});
        return;
      }

      res.json({
        fallback: false,
        reply: result.replyText,
        model: result.model,
        grounded: result.grounded,
        groundingSources: result.groundingSources,
        searchNotice,
      });
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : 'Gemini chat request failed.';
      const cleanMsg = rawMsg.includes('RESOURCE_EXHAUSTED')
        ? 'Gemini API quota reached for this model. Try switching to Fast mode or check your API quota.'
        : rawMsg;
      console.error('Gemini chat error:', error);
      res.status(502).json({error: cleanMsg});
    }
  });

  // Google Search Grounding endpoint for live city air-quality advisories & local smog updates
  app.post('/api/search-advisories', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        fallback: true,
        reason: 'GEMINI_API_KEY is not configured; live web advisory search is unavailable.',
      });
      return;
    }

    const body = req.body as {
      city?: unknown;
      language?: unknown;
      topic?: unknown;
      airQuality?: Record<string, unknown> | null;
      weather?: Record<string, unknown> | null;
    };
    const city = typeof body?.city === 'string' ? body.city.trim().slice(0, 100) : '';
    if (!city) {
      res.status(400).json({error: 'City name is required.'});
      return;
    }
    const language = body?.language === 'hi' ? 'Hindi' : 'English';
    const topic =
      typeof body?.topic === 'string' && body.topic.trim()
        ? body.topic.trim().slice(0, 200)
        : `current air quality advisories, winter smog alerts, and public transport or pollution restrictions in ${city}`;

    const prompt = `Provide a concise, factual summary in ${language} about: ${topic}. Focus on verified current public advisories, pollution control measures, or school/outdoor alerts in ${city}. If no recent official alert is found, state that clearly without guessing. Write in clean plain text only with no Markdown symbols (no **, *, #, ##, ###, backticks, or ---).`;

    const runAdvisorySearch = async (targetModel: FreeChatModel) => {
      return ai.models.generateContent({
        model: targetModel,
        contents: prompt,
        config: {
          tools: [{googleSearch: {}}],
        },
      });
    };

    try {
      let modelUsed: FreeChatModel = 'gemini-4-hydrogen';
      let response;
      let grounded = true;
      let notice: string | undefined;

      try {
        response = await runAdvisorySearch('gemini-4-hydrogen');
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isQuota =
          primaryMsg.includes('429') || primaryMsg.includes('RESOURCE_EXHAUSTED');
        if (!isQuota) {
          throw primaryErr;
        }
        try {
          modelUsed = 'gemini-3.1-flash-lite';
          response = await runAdvisorySearch('gemini-3.1-flash-lite');
        } catch (secondaryErr) {
          const secMsg =
            secondaryErr instanceof Error ? secondaryErr.message : String(secondaryErr);
          const secQuota = secMsg.includes('429') || secMsg.includes('RESOURCE_EXHAUSTED');
          if (!secQuota) {
            throw secondaryErr;
          }
          grounded = false;
          notice =
            'Live Google Search grounding quota is currently exhausted; showing a real-time advisory based on live Open-Meteo measurements.';
          modelUsed = 'gemini-4-hydrogen';
          const telemetryPrompt = `Generate a concise, practical public health and commute air-quality advisory in ${language} for ${city} based strictly on these live Open-Meteo readings:
Air Quality: ${JSON.stringify(body.airQuality ?? null)}
Weather: ${JSON.stringify(body.weather ?? null)}

Rules:
- Only cite numbers present in the JSON above; if any metric is null/missing, state it is unavailable.
- Clearly note practical steps for outdoor exposure, indoor ventilation timing, and low-emission commuting.
- Do NOT claim to have fetched municipal press releases or live news since web search is offline.
- Write in clean plain text ONLY. Do not use any Markdown formatting or symbols such as **, *, #, ##, ###, backticks (\`), or ---. Use simple headings on their own line and plain • bullets.`;

          try {
            response = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: telemetryPrompt,
            });
          } catch {
            modelUsed = 'gemini-3.1-flash-lite';
            response = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: telemetryPrompt,
            });
          }
        }
      }

      const summary = stripMarkdownFormatting(response.text ?? '');
      const sources = grounded
        ? extractGroundingSources(
            response.candidates?.[0]?.groundingMetadata?.groundingChunks as
              | Array<{web?: {uri?: string; title?: string}}>
              | undefined,
          )
        : [];

      res.json({
        fallback: false,
        model: modelUsed,
        grounded,
        notice,
        summary,
        sources,
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      const rawMsg =
        error instanceof Error ? error.message : 'Unable to retrieve Google Search advisories.';
      const cleanMsg = rawMsg.includes('RESOURCE_EXHAUSTED')
        ? 'Gemini advisory quota reached. Please wait a moment and try again.'
        : rawMsg;
      console.error('Search grounding error:', error);
      res.status(502).json({error: cleanMsg});
    }
  });

  // Legacy single-turn assistant endpoint retained for compatibility
  app.post('/api/assistant', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        fallback: true,
        reason: 'Optional Gemini API key is not configured on the server.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      profile?: Record<string, unknown>;
      airQuality?: Record<string, unknown>;
      weather?: Record<string, unknown>;
      language?: unknown;
    };

    const question =
      typeof body?.question === 'string' ? body.question.trim().slice(0, 600) : '';
    if (!question) {
      res.status(400).json({error: 'Question is required.'});
      return;
    }

    const language = body?.language === 'hi' ? 'Hindi' : 'English';
    const contextPayload = {
      profile: body.profile ?? null,
      airQuality: body.airQuality ?? null,
      weather: body.weather ?? null,
    };

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `User question: ${question}\n\nVerified live context JSON:\n${JSON.stringify(contextPayload)}`,
        config: {
          systemInstruction: `You are BreatheBetter, a practical urban air quality assistant.
Respond in ${language}.
Strict truthfulness and safety rules:
1. ONLY cite pollutant numbers, AQI values, weather values, or city names present in the provided JSON. If any metric is null or missing, explicitly state it is unavailable. Never invent live readings.
2. Clearly distinguish between personal exposure reduction and emission reduction.
3. Never claim any mask, houseplant, or household step completely eliminates pollution exposure.
4. Prioritize free and low-cost actions suited to the user's lifestyle and commute.
5. Return ONLY valid JSON with keys: directAnswer (string), recommendations (string[]), reasons (string[]), expectedImpact (string), exposureVsEmissionNote (string), dataLimitations (string).`,
          responseMimeType: 'application/json',
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        directAnswer?: string;
        recommendations?: string[];
        reasons?: string[];
        expectedImpact?: string;
        exposureVsEmissionNote?: string;
        dataLimitations?: string;
      };

      if (!parsed.directAnswer || !Array.isArray(parsed.recommendations)) {
        res.json({fallback: true, reason: 'Unexpected AI response shape.'});
        return;
      }

      res.json({
        fallback: false,
        result: {
          directAnswer: parsed.directAnswer,
          recommendations: parsed.recommendations.slice(0, 5),
          reasons: Array.isArray(parsed.reasons) ? parsed.reasons.slice(0, 4) : [],
          expectedImpact: parsed.expectedImpact ?? '',
          exposureVsEmissionNote: parsed.exposureVsEmissionNote ?? '',
          dataLimitations: parsed.dataLimitations ?? '',
          source: 'gemini-enhanced',
        },
      });
    } catch (error) {
      console.error('Optional Gemini assistant fallback triggered:', error);
      res.json({
        fallback: true,
        reason: 'AI service unavailable; using local recommendation engine.',
      });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled /api error:', err);
    res.status(500).json({error: 'Internal server error.'});
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheBetter server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BreatheBetter server:', err);
  process.exit(1);
});

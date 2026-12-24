import { createHash } from 'node:crypto';
import { CATEGORIES, COMPLEXITIES } from './points.js';

const AREAS = ['מטבח', 'סלון', 'חדר אמבטיה', 'שירותים', 'מרפסת', 'כניסה', 'חדר שינה', 'כללי'];
// How much there is to do, as the AI sees it, sets the effort level and so the points.
const AMOUNTS = { few: "low", some: "medium", many: "high" };
const CATEGORY_NAME = { cleaning: "ניקיון", shopping: "קניות", bills: "חשבונות", maintenance: "תחזוקה", other: "מטלה" };
const VERDICTS = ['approved', 'retake', 'rejected', 'uncertain'];

// Demo mode: used when no AI Gateway credential is set. It does not look at the picture's
// content. It is deterministic so the whole flow can be shown, and results are marked demo.
function demoAi() {
  const digest = (photo) => createHash('sha256').update(photo.data).digest();
  return {
    demo: true,
    async analyze(photo) {
      if (photo.data.length < 3000) return { retake: true, reason: 'התמונה קטנה או לא ברורה. אפשר לצלם שוב, קצת יותר קרוב ובאור טוב?', demo: true };
      const d = digest(photo);
      const category = ['cleaning', 'cleaning', 'shopping', 'bills', 'maintenance'][d[0] % 5];
      const amount = Object.keys(AMOUNTS)[d[1] % 3];
      const area = AREAS[d[2] % AREAS.length];
      return {
        category,
        complexity: AMOUNTS[amount],
        amount,
        area,
        title: `${CATEGORY_NAME[category]}: ${area}`,
        summary: 'הצעת הדגמה: התמונה לא נותחה בפועל.',
        demo: true,
      };
    },
    async verify(before, after) {
      if (after.data.length < 3000) return { verdict: 'retake', reason: 'התמונה קטנה או לא ברורה. אפשר לצלם שוב?', demo: true };
      if (digest(before).equals(digest(after))) return { verdict: 'rejected', reason: 'תמונת ה־After זהה לתמונת ה־Before, ולכן לא נראה שינוי.', demo: true };
      return { verdict: 'approved', reason: 'אימות הדגמה: תוכן התמונות לא נבדק בפועל.', demo: true };
    },
  };
}

const dataUrl = (p) => `data:${p.mime};base64,${p.data.toString('base64')}`;

function parseJson(text) {
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) throw new Error('model did not return JSON');
  return JSON.parse(match[0]);
}

function gatewayAi({ baseUrl, token, model, path = '/v1/chat/completions', fetchImpl = fetch }) {
  async function ask(report, images, instruction) {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        messages: [{ role: 'user', content: [{ type: 'text', text: instruction }, ...images.map((p) => ({ type: 'image_url', image_url: { url: dataUrl(p) } }))] }],
      }),
    });
    if (!res.ok) throw new Error(`AI gateway returned ${res.status}`);
    const response = await res.json();
    report?.(response.usage);
    return parseJson(response.choices?.[0]?.message?.content);
  }

  return {
    demo: false, model,
    async analyze(photo, report) {
      const r = await ask(report, [photo],
        `You help roommates share chores fairly. Look at the photo and answer ONLY with JSON: {"category": one of ${CATEGORIES.join('|')}, "title": a short Hebrew chore name of up to 6 words that says what to do, such as "לשטוף את הכלים בכיור", "amount": how much there is to do: "few" for a handful of items or a small spot, "some" for a moderate amount, "many" for a large pile or a big mess, "area": a short Hebrew room name, "summary": one neutral Hebrew sentence that mentions the amount seen}. If the photo is too dark, blurry or unclear to tell what needs doing, answer instead ONLY with {"retake": true, "reason": one short, kind Hebrew sentence on how to take a better photo}. Never judge people.`);
      if (r.retake === true) return { retake: true, reason: String(r.reason ?? 'אפשר לצלם שוב, קרוב יותר ובאור טוב?').slice(0, 200), demo: false };
      const complexity = AMOUNTS[r.amount] ?? r.complexity;
      if (!CATEGORIES.includes(r.category) || !COMPLEXITIES.includes(complexity)) throw new Error('unexpected AI answer');
      return { category: r.category, title: String(r.title ?? '').trim().slice(0, 120), amount: AMOUNTS[r.amount] ? r.amount : null, complexity, area: String(r.area ?? '').slice(0, 40), summary: String(r.summary ?? '').slice(0, 200), demo: false };
    },
    async verify(before, after, task, report) {
      const r = await ask(report, [before, after],
        `Chore: "${task.title}". The first image is BEFORE and the second is AFTER. Decide if the chore appears done. A photo cannot prove everything, so use "uncertain" when unsure. Answer ONLY with JSON: {"verdict": one of ${VERDICTS.join('|')}, "reason": one short, kind Hebrew sentence}. "retake" means the photo quality does not allow a decision. Never judge people.`);
      if (!VERDICTS.includes(r.verdict)) throw new Error('unexpected AI answer');
      return { verdict: r.verdict, reason: String(r.reason ?? '').slice(0, 300), demo: false };
    },
  };
}

// Which AI answers: Neon's gateway, or Google Gemini (its free tier needs no card), else demo mode.
// AI_MODE=demo forces the demo. A Gemini key is read from the environment, never from code.
export function createAi(env = process.env, fetchImpl = fetch) {
  if (env.AI_MODE === 'demo') return demoAi();
  if (env.NEON_AI_GATEWAY_BASE_URL && env.NEON_AI_GATEWAY_TOKEN) {
    return gatewayAi({ baseUrl: env.NEON_AI_GATEWAY_BASE_URL, token: env.NEON_AI_GATEWAY_TOKEN, model: env.AI_MODEL ?? 'claude-haiku-4-5', fetchImpl });
  }
  if (env.GEMINI_API_KEY) {
    return gatewayAi({
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', path: '/chat/completions',
      token: env.GEMINI_API_KEY, model: env.AI_MODEL ?? 'gemini-3.5-flash-lite', fetchImpl,
    });
  }
  // Never award production points based on simulated image recognition.
  if (env.RAILWAY_ENVIRONMENT_NAME === 'production') {
    return {
      ...demoAi(),
      async verify() {
        return { verdict: 'uncertain', reason: 'אין שירות אימות פעיל. נדרשת בדיקה של שותף אחר.', demo: true };
      },
    };
  }
  return demoAi();
}

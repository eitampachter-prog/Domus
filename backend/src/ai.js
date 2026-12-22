import { createHash } from 'node:crypto';
import { CATEGORIES, COMPLEXITIES } from './points.js';

const AREAS = ['מטבח', 'סלון', 'חדר אמבטיה', 'שירותים', 'מרפסת', 'כניסה', 'חדר שינה', 'כללי'];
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
      return {
        category: ['cleaning', 'cleaning', 'shopping', 'bills', 'maintenance'][d[0] % 5],
        complexity: COMPLEXITIES[d[1] % 3],
        area: AREAS[d[2] % AREAS.length],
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
  async function ask(images, instruction) {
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
    return parseJson((await res.json()).choices?.[0]?.message?.content);
  }

  return {
    demo: false,
    async analyze(photo) {
      const r = await ask([photo],
        `You help roommates share chores fairly. Look at the photo and answer ONLY with JSON: {"category": one of ${CATEGORIES.join('|')}, "complexity": one of ${COMPLEXITIES.join('|')}, "area": a short Hebrew room name, "summary": one neutral Hebrew sentence about the effort}. If the photo is too dark, blurry or unclear to tell what needs doing, answer instead ONLY with {"retake": true, "reason": one short, kind Hebrew sentence on how to take a better photo}. Never judge people.`);
      if (r.retake === true) return { retake: true, reason: String(r.reason ?? 'אפשר לצלם שוב, קרוב יותר ובאור טוב?').slice(0, 200), demo: false };
      if (!CATEGORIES.includes(r.category) || !COMPLEXITIES.includes(r.complexity)) throw new Error('unexpected AI answer');
      return { category: r.category, complexity: r.complexity, area: String(r.area ?? '').slice(0, 40), summary: String(r.summary ?? '').slice(0, 200), demo: false };
    },
    async verify(before, after, task) {
      const r = await ask([before, after],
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
      token: env.GEMINI_API_KEY, model: env.AI_MODEL ?? 'gemini-2.5-flash-lite', fetchImpl,
    });
  }
  return demoAi();
}

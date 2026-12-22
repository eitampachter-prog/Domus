export const COMPLEXITIES = ['low', 'medium', 'high'];

// ניקיון, קניות and חשבונות come from the product decisions in CLAUDE.md.
// תחזוקה and אחר are proposed values and still need a product decision.
export const POINTS = {
  cleaning: { low: 10, medium: 20, high: 35 },
  shopping: { low: 10, medium: 15, high: 25 },
  bills: { low: 15, medium: 20, high: 30 },
  maintenance: { low: 15, medium: 25, high: 40 },
  other: { low: 10, medium: 20, high: 30 },
};
export const CATEGORIES = Object.keys(POINTS);

export const pointsFor = (category, complexity) => POINTS[category]?.[complexity] ?? null;

// The user may move the AI's suggestion by one level, up or down, before publishing.
export const withinOneLevel = (suggested, chosen) =>
  Math.abs(COMPLEXITIES.indexOf(suggested) - COMPLEXITIES.indexOf(chosen)) <= 1;

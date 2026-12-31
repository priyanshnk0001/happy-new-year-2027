// 42 unique, universal, inclusive New Year 2027 wishes across 12 categories.
// Zero gender assumptions, religious references, community-specific language, or relationship assumptions.

export const WISHES = [
  { id: 1, category: 'Happiness', text: (n) => `${n}, may this year bring you beautiful opportunities and countless reasons to smile.` },
  { id: 2, category: 'Happiness', text: (n) => `May joy find you in unexpected places, ${n} — bright mornings, easy laughter, and small victories.` },
  { id: 3, category: 'Happiness', text: (n) => `Wishing you a 2027 where happiness feels like the way you travel, ${n}, not just a destination.` },
  { id: 4, category: 'Happiness', text: (n) => `May ordinary days gently turn into your favorite memories throughout 2027, ${n}.` },

  { id: 5, category: 'Success', text: (n) => `${n}, may every quiet effort you put in bloom into proud achievements this year.` },
  { id: 6, category: 'Success', text: (n) => `May your dreams find their direction, your efforts find their reward, and your days find more happiness.` },
  { id: 7, category: 'Success', text: (n) => `May 2027 bring clarity to your plans and momentum to everything you build, ${n}.` },
  { id: 8, category: 'Success', text: (n) => `Here is to meaningful milestones that leave you proud and energized, ${n}.` },

  { id: 9, category: 'Peace', text: (n) => `May 2027 bring calm to your mind and plenty of room to breathe deeply, ${n}.` },
  { id: 10, category: 'Peace', text: (n) => `${n}, may you release old weight and walk lightly into everything beautiful that comes next.` },
  { id: 11, category: 'Peace', text: (n) => `Wishing you unhurried mornings, restful nights, and steady quiet strength, ${n}.` },

  { id: 12, category: 'Growth', text: (n) => `${n}, may 2027 introduce you to the most confident and capable version of yourself.` },
  { id: 13, category: 'Growth', text: (n) => `May you outgrow old doubts and step brightly into fresh skills and wiser choices, ${n}.` },
  { id: 14, category: 'Growth', text: (n) => `Here is to the courage to evolve and the grace to celebrate how far you have come, ${n}.` },

  { id: 15, category: 'New Beginnings', text: (n) => `A fresh calendar opens before you, ${n}. May every blank page invite curiosity and bold starts.` },
  { id: 16, category: 'New Beginnings', text: (n) => `May every ending quietly turn into a doorway leading somewhere wonderful, ${n}.` },
  { id: 17, category: 'New Beginnings', text: (n) => `${n}, may 2027 feel like opening a window on the clearest morning of a brand-new season.` },
  { id: 18, category: 'New Beginnings', text: (n) => `Here is to fresh air, clear skies, and unforgettable first chapters, ${n}.` },

  { id: 19, category: 'Dreams', text: (n) => `Dream with imagination and move with courage, ${n} — 2027 holds more possibility than you know.` },
  { id: 20, category: 'Dreams', text: (n) => `May the ideas you carried quietly finally find their moment to shine, ${n}.` },
  { id: 21, category: 'Dreams', text: (n) => `${n}, may you never shrink your hopes to fit an ordinary frame.` },

  { id: 22, category: 'Gratitude', text: (n) => `May 2027 give you countless reasons to pause and feel genuinely thankful, ${n}.` },
  { id: 23, category: 'Gratitude', text: (n) => `${n}, may small kindnesses and familiar comforts light up every week of your year.` },
  { id: 24, category: 'Gratitude', text: (n) => `Here is to appreciating what is already good while welcoming what is even brighter, ${n}.` },

  { id: 25, category: 'Well-being', text: (n) => `Wishing you vibrant energy, restorative rest, and gentle balance all through 2027, ${n}.` },
  { id: 26, category: 'Well-being', text: (n) => `${n}, may you offer yourself the same patience and kindness you share with the world.` },
  { id: 27, category: 'Well-being', text: (n) => `May 2027 bring steady vitality and routines that make you feel truly alive, ${n}.` },

  { id: 28, category: 'Connection', text: (n) => `${n}, may genuine people cheer for your wins and share your brightest laughs.` },
  { id: 29, category: 'Connection', text: (n) => `May old bonds grow warmer and new connections arrive right when they brighten your path, ${n}.` },
  { id: 30, category: 'Connection', text: (n) => `Wishing you honest conversations and easy laughter around every table in 2027, ${n}.` },

  { id: 31, category: 'Hope', text: (n) => `Whenever a road feels uncertain, ${n}, may a gentle sign of hope remind you brighter miles are ahead.` },
  { id: 32, category: 'Hope', text: (n) => `May optimism become a quiet, steady habit for you all year long, ${n}.` },
  { id: 33, category: 'Hope', text: (n) => `${n}, may you always know that many of your very best days are still arriving.` },

  { id: 34, category: 'Adventure', text: (n) => `Here is to new places, spontaneous detours, and stories you will love retelling, ${n}.` },
  { id: 35, category: 'Adventure', text: (n) => `${n}, may 2027 invite you to discover how wide and welcoming the world can be.` },
  { id: 36, category: 'Adventure', text: (n) => `May your calendar hold exciting plans that leave you feeling deeply inspired, ${n}.` },

  { id: 37, category: 'Opportunities', text: (n) => `May the right doors open at just the right moments in 2027, ${n}.` },
  { id: 38, category: 'Opportunities', text: (n) => `${n}, may fortunate encounters and timely breakthroughs brighten your entire year.` },
  { id: 39, category: 'Opportunities', text: (n) => `Here is to discovering possibilities you have not even pictured yet, ${n}.` },

  { id: 40, category: 'Wonder', text: (n) => `May 2027 surprise you in the most beautiful ways, ${n}.` },
  { id: 41, category: 'Wonder', text: (n) => `${n}, may you keep noticing the quiet magic tucked inside every new sunrise.` },
  { id: 42, category: 'Wonder', text: (n) => `May every month ahead bring at least one moment you never want to forget, ${n}.` },
];

export const ENVELOPE_WISHES = [
  'May 2027 surprise you in the most beautiful ways.',
  'Something wonderful is quietly making its way to you.',
  'Your brightest memories may still be waiting to happen.',
  'May light, warmth, and good timing follow every step you take.',
];

export const CONSTELLATION_WISHES = [
  { id: 'happiness', label: 'Happiness', x: 16, y: 58 },
  { id: 'growth', label: 'Growth', x: 27, y: 34 },
  { id: 'success', label: 'Success', x: 43, y: 24 },
  { id: 'peace', label: 'Peace', x: 54, y: 52 },
  { id: 'beginnings', label: 'New Beginnings', x: 67, y: 28 },
  { id: 'memories', label: 'Wonderful Memories', x: 80, y: 44 },
  { id: 'opportunities', label: 'Opportunities', x: 88, y: 22 },
];

export const STAR_TAP_WISHES = [
  'More reasons to smile.',
  'Unexpected good news.',
  'Calm, bright mornings.',
  'Courage for bold dreams.',
  'Warm moments worth keeping.',
  'Open doors ahead.',
  'Quiet peace every day.',
];

import { sanitizeName } from '../utils/urlUtils.js';

// 44 unique short firework wishes — EVERY wish dynamically includes the visitor's name.
export const SHORT_FIREWORK_WISHES = [
  (n) => `${n}, Keep Shining!`,
  (n) => `${n}, Dream Big!`,
  (n) => `${n}, Stay Amazing!`,
  (n) => `${n}, Endless Happiness!`,
  (n) => `${n}, More Smiles!`,
  (n) => `${n}, Shine Brighter!`,
  (n) => `${n}, Great Adventures!`,
  (n) => `${n}, Beautiful Moments!`,
  (n) => `${n}, Keep Growing!`,
  (n) => `${n}, Infinite Joy!`,
  (n) => `${n}, Big Dreams!`,
  (n) => `${n}, Stay Wonderful!`,
  (n) => `${n}, Pure Happiness!`,
  (n) => `${n}, Fresh Beginnings!`,
  (n) => `${n}, Great Success!`,
  (n) => `${n}, Amazing Memories!`,
  (n) => `${n}, Limitless Possibilities!`,
  (n) => `${n}, Endless Opportunities!`,
  (n) => `${n}, Peace Within!`,
  (n) => `${n}, Bold Steps!`,
  (n) => `${n}, Bright Horizons!`,
  (n) => `${n}, Good Energy!`,
  (n) => `${n}, Golden Days!`,
  (n) => `${n}, Fearless Courage!`,
  (n) => `${n}, Quiet Peace!`,
  (n) => `${n}, Happy Surprises!`,
  (n) => `${n}, Warm Laughter!`,
  (n) => `${n}, Unstoppable You!`,
  (n) => `${n}, Brighter Tomorrow!`,
  (n) => `${n}, Shine On!`,
  (n) => `${n}, Pure Joy!`,
  (n) => `${n}, Sweet Victory!`,
  (n) => `${n}, Open Doors!`,
  (n) => `${n}, Spark More Joy!`,
  (n) => `${n}, Rise Higher!`,
  (n) => `${n}, Timeless Memories!`,
  (n) => `${n}, Gentle Calm!`,
  (n) => `${n}, Stay Curious!`,
  (n) => `${n}, New Horizons!`,
  (n) => `${n}, Magical Days!`,
  (n) => `${n}, Happy Heart!`,
  (n) => `${n}, True Success!`,
  (n) => `${n}, Bright Future!`,
  (n) => `${n} ✨`,
];

let _personalizedWishCursor = 0;

/**
 * Single centralized wish generator for EVERY firework explosion.
 * Never returns a generic wish without the visitor's name.
 */
export function generatePersonalizedWish(name) {
  const cleanName = sanitizeName(name);
  if (!cleanName) return null;
  const idx = _personalizedWishCursor % SHORT_FIREWORK_WISHES.length;
  _personalizedWishCursor += 1;
  return SHORT_FIREWORK_WISHES[idx](cleanName);
}

// Keep alias so any existing import stays compatible
export const pickShortFireworkWish = generatePersonalizedWish;

export function pickRandomWish(excludeId = null) {
  const pool = excludeId ? WISHES.filter((w) => w.id !== excludeId) : WISHES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickRandomEnvelopeWish() {
  return ENVELOPE_WISHES[Math.floor(Math.random() * ENVELOPE_WISHES.length)];
}

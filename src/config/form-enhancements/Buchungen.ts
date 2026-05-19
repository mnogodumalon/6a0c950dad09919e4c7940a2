// Auto-generated. Per-entity form-enhancements config for "Buchungen".
// The sandbox sub-agent (Step 0) may overwrite this file with a richer config.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [
    'kunde',
    'katze',
    'unterkunftstyp',
    { row: ['ankunftsdatum', 'abreisedatum'] },
    'zusatzleistungen',
    'gesamtpreis',
    'notizen',
  ],
  defaults: {
    ankunftsdatum: { kind: 'today', withTime: true },
    abreisedatum: { kind: 'todayOffset', days: 3, withTime: true },
  },
  computed: {
    '_buchung_dauer_nächte': { kind: 'dateDiff', from: 'ankunftsdatum', to: 'abreisedatum', unit: 'days' },
    'gesamtpreis': (_fields, ctx) => {
      const extras = ctx.sumOver('zusatzleistungen', it => Number(it.fields.preis ?? 0));
      return extras;
    },
  },
};

// Build-time-populated field dependencies for MODUS-2 arrow functions in
// `computed`. The sub-agent leaves this empty; scripts/parse-formulas.mjs
// fills it after Step 0 by regex-extracting ctx.* calls from each function
// body. The dialog feeds these into classifyComputed so MODUS-2 entries get
// inline anchors instead of always landing in the aggregate section.
export const computedDeps: Record<string, string[]> = {
  'gesamtpreis': ['zusatzleistungen'],
};

// Build-time-populated applookup (ownKey → lookupKey) pairs found in MODUS-2
// arrow functions. Filled by scripts/parse-formulas.mjs from regex matches
// on `ctx.applookup('x','y')` and `ctx.applookupAny('x','y')`. The dialog
// merges this with MODUS-1 refs extracted at render time, so every numeric
// field the formula pulls from a selected lookup is surfaced as an inline
// hint next to the lookup combobox.
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    telefon?: string;
    email?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
  };
}

export interface Katzen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    katzenname?: string;
    rasse?: string;
    geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    geschlecht?: LookupValue;
    besonderheiten?: string;
    kunde?: string; // applookup -> URL zu 'Kunden' Record
  };
}

export interface Zusatzleistungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    leistungsname?: string;
    beschreibung?: string;
    preis?: number;
  };
}

export interface Buchungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kunde?: string; // applookup -> URL zu 'Kunden' Record
    katze?: string; // applookup -> URL zu 'Katzen' Record
    ankunftsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    abreisedatum?: string; // Format: YYYY-MM-DD oder ISO String
    unterkunftstyp?: LookupValue;
    zusatzleistungen?: string;
    gesamtpreis?: number;
    notizen?: string;
  };
}

export const APP_IDS = {
  KUNDEN: '6a0c94ea75a0f54948191adc',
  KATZEN: '6a0c94f27a84104b6a5e1822',
  ZUSATZLEISTUNGEN: '6a0c94f4d783ffd31437465c',
  BUCHUNGEN: '6a0c94f47af10e826fbfe80f',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'katzen': {
    geschlecht: [{ key: "maennlich", label: "Männlich" }, { key: "weiblich", label: "Weiblich" }, { key: "unbekannt", label: "Unbekannt" }],
  },
  'buchungen': {
    unterkunftstyp: [{ key: "komfortbox", label: "Komfortbox" }, { key: "deluxe_suite", label: "Deluxe-Suite" }, { key: "standardbox", label: "Standardbox" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kunden': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
  },
  'katzen': {
    'katzenname': 'string/text',
    'rasse': 'string/text',
    'geburtsdatum': 'date/date',
    'geschlecht': 'lookup/radio',
    'besonderheiten': 'string/textarea',
    'kunde': 'applookup/select',
  },
  'zusatzleistungen': {
    'leistungsname': 'string/text',
    'beschreibung': 'string/textarea',
    'preis': 'number',
  },
  'buchungen': {
    'kunde': 'applookup/select',
    'katze': 'applookup/select',
    'ankunftsdatum': 'date/datetimeminute',
    'abreisedatum': 'date/datetimeminute',
    'unterkunftstyp': 'lookup/select',
    'zusatzleistungen': 'multipleapplookup/select',
    'gesamtpreis': 'number',
    'notizen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKunden = StripLookup<Kunden['fields']>;
export type CreateKatzen = StripLookup<Katzen['fields']>;
export type CreateZusatzleistungen = StripLookup<Zusatzleistungen['fields']>;
export type CreateBuchungen = StripLookup<Buchungen['fields']>;
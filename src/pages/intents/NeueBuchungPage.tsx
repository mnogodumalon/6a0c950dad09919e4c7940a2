import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { BudgetTracker } from '@/components/BudgetTracker';
import { StatusBadge } from '@/components/StatusBadge';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { KatzenDialog } from '@/components/dialogs/KatzenDialog';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { Kunden, Katzen, Zusatzleistungen } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  IconUser,
  IconCat,
  IconStar,
  IconCalendar,
  IconCheck,
  IconArrowLeft,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Kunde' },
  { label: 'Katze' },
  { label: 'Leistungen' },
  { label: 'Details' },
  { label: 'Bestätigung' },
];

function formatPrice(val: number | undefined | null): string {
  if (val == null) return '€0.00';
  return `€${val.toFixed(2)}`;
}

function formatDateForDisplay(dateStr: string | undefined): string {
  if (!dateStr) return '–';
  try {
    return format(parseISO(dateStr), 'dd.MM.yyyy HH:mm');
  } catch {
    return dateStr;
  }
}

export default function NeueBuchungPage() {
  const { kunden, katzen, zusatzleistungen, loading, error, fetchAll } = useDashboardData();
  const [searchParams, setSearchParams] = useSearchParams();

  // Wizard state
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedKundeId, setSelectedKundeId] = useState<string | null>(null);
  const [selectedKatzeId, setSelectedKatzeId] = useState<string | null>(null);
  const [selectedZusatzleistungenIds, setSelectedZusatzleistungenIds] = useState<string[]>([]);

  // Step 4 form fields
  const [ankunftsdatum, setAnkunftsdatum] = useState('');
  const [abreisedatum, setAbreisedatum] = useState('');
  const [unterkunftstyp, setUnterkunftstyp] = useState('');
  const [notizen, setNotizen] = useState('');
  const [gesamtpreis, setGesamtpreis] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Dialog states
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);
  const [katzenDialogOpen, setKatzenDialogOpen] = useState(false);

  // Confirmation state
  const [createdBuchungId, setCreatedBuchungId] = useState<string | null>(null);

  // Deep-link: read ?kundeId and ?step on mount
  useEffect(() => {
    const urlKundeId = searchParams.get('kundeId');
    const urlStep = parseInt(searchParams.get('step') ?? '', 10);

    if (urlKundeId) {
      setSelectedKundeId(urlKundeId);
      const targetStep = urlStep >= 2 && urlStep <= 5 ? urlStep : 2;
      setCurrentStep(targetStep);
    } else if (urlStep >= 1 && urlStep <= 5) {
      setCurrentStep(urlStep);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync step to URL
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (currentStep > 1) {
      params.set('step', String(currentStep));
    } else {
      params.delete('step');
    }
    if (selectedKundeId) {
      params.set('kundeId', selectedKundeId);
    } else {
      params.delete('kundeId');
    }
    setSearchParams(params, { replace: true });
  }, [currentStep, selectedKundeId, setSearchParams, searchParams]);

  // Computed: total of selected Zusatzleistungen
  const zusatzleistungenTotal = useMemo(() => {
    return selectedZusatzleistungenIds.reduce((sum, id) => {
      const z = zusatzleistungen.find(z => z.record_id === id);
      return sum + (z?.fields.preis ?? 0);
    }, 0);
  }, [selectedZusatzleistungenIds, zusatzleistungen]);

  // Sync gesamtpreis when services change
  useEffect(() => {
    setGesamtpreis(zusatzleistungenTotal);
  }, [zusatzleistungenTotal]);

  // Derived data
  const selectedKunde = useMemo(
    () => kunden.find(k => k.record_id === selectedKundeId) ?? null,
    [kunden, selectedKundeId]
  );

  const selectedKatze = useMemo(
    () => katzen.find(k => k.record_id === selectedKatzeId) ?? null,
    [katzen, selectedKatzeId]
  );

  const filteredKatzen = useMemo(() => {
    if (!selectedKundeId) return [];
    return katzen.filter(k => {
      const kundeUrl = k.fields.kunde ?? '';
      return kundeUrl.includes(selectedKundeId);
    });
  }, [katzen, selectedKundeId]);

  const selectedZusatzleistungen = useMemo(
    () => zusatzleistungen.filter(z => selectedZusatzleistungenIds.includes(z.record_id)),
    [zusatzleistungen, selectedZusatzleistungenIds]
  );

  const unterkunftsOptions = LOOKUP_OPTIONS['buchungen']?.['unterkunftstyp'] ?? [];

  // Handlers
  function handleSelectKunde(id: string) {
    setSelectedKundeId(id);
    setSelectedKatzeId(null);
    setCurrentStep(2);
  }

  function handleSelectKatze(id: string) {
    setSelectedKatzeId(id);
    setCurrentStep(3);
  }

  function toggleZusatzleistung(id: string) {
    setSelectedZusatzleistungenIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function handleCreateBuchung() {
    if (!selectedKundeId || !selectedKatzeId) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await LivingAppsService.createBuchungenEntry({
        kunde: createRecordUrl(APP_IDS.KUNDEN, selectedKundeId),
        katze: createRecordUrl(APP_IDS.KATZEN, selectedKatzeId),
        zusatzleistungen: selectedZusatzleistungenIds.map(id =>
          createRecordUrl(APP_IDS.ZUSATZLEISTUNGEN, id)
        ) as unknown as string,
        ankunftsdatum: ankunftsdatum || undefined,
        abreisedatum: abreisedatum || undefined,
        unterkunftstyp: unterkunftstyp || undefined,
        notizen: notizen || undefined,
        gesamtpreis: gesamtpreis,
      });
      // Extract the created record ID
      const entries = Object.entries(result as Record<string, unknown>);
      const firstEntry = entries[0];
      if (firstEntry) {
        setCreatedBuchungId(firstEntry[0]);
      }
      setCurrentStep(5);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Fehler beim Erstellen der Buchung');
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setCurrentStep(1);
    setSelectedKundeId(null);
    setSelectedKatzeId(null);
    setSelectedZusatzleistungenIds([]);
    setAnkunftsdatum('');
    setAbreisedatum('');
    setUnterkunftstyp('');
    setNotizen('');
    setGesamtpreis(0);
    setSaveError(null);
    setCreatedBuchungId(null);
  }

  // ALL hooks are above — early return only after hooks
  return (
    <IntentWizardShell
      title="Neue Buchung"
      subtitle="Erstelle eine vollständige Buchung in wenigen Schritten."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Kunde auswählen */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <IconUser size={20} className="text-primary" />
              Kunde auswählen
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle einen bestehenden Kunden aus oder lege einen neuen an.
            </p>
          </div>
          <EntitySelectStep
            items={kunden.map((k: Kunden) => ({
              id: k.record_id,
              title: `${k.fields.vorname ?? ''} ${k.fields.nachname ?? ''}`.trim() || '(Kein Name)',
              subtitle: [k.fields.email, k.fields.telefon].filter(Boolean).join(' · '),
              icon: <IconUser size={18} className="text-primary" />,
            }))}
            onSelect={handleSelectKunde}
            searchPlaceholder="Kunde suchen..."
            emptyIcon={<IconUser size={32} />}
            emptyText="Noch keine Kunden vorhanden."
            createLabel="Neuen Kunden anlegen"
            onCreateNew={() => setKundenDialogOpen(true)}
            createDialog={
              <KundenDialog
                open={kundenDialogOpen}
                onClose={() => setKundenDialogOpen(false)}
                onSubmit={async (fields) => {
                  const result = await LivingAppsService.createKundenEntry(fields);
                  await fetchAll();
                  // Auto-select the newly created customer
                  const entries = Object.entries(result as Record<string, unknown>);
                  const firstEntry = entries[0];
                  if (firstEntry) {
                    handleSelectKunde(firstEntry[0]);
                  }
                  setKundenDialogOpen(false);
                }}
              />
            }
          />
        </div>
      )}

      {/* Step 2: Katze auswählen */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <IconCat size={20} className="text-primary" />
                Katze auswählen
              </h2>
              {selectedKunde && (
                <p className="text-sm text-muted-foreground mt-1">
                  Katzen von{' '}
                  <span className="font-medium text-foreground">
                    {selectedKunde.fields.vorname} {selectedKunde.fields.nachname}
                  </span>
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCurrentStep(1)} className="gap-1.5">
              <IconArrowLeft size={15} />
              Kunde ändern
            </Button>
          </div>

          <EntitySelectStep
            items={filteredKatzen.map((k: Katzen) => {
              let subtitle = '';
              if (k.fields.rasse) subtitle += k.fields.rasse;
              if (k.fields.geburtsdatum) {
                try {
                  const formatted = format(parseISO(k.fields.geburtsdatum), 'dd.MM.yyyy');
                  subtitle += (subtitle ? ' · ' : '') + `geb. ${formatted}`;
                } catch {
                  subtitle += (subtitle ? ' · ' : '') + `geb. ${k.fields.geburtsdatum}`;
                }
              }
              return {
                id: k.record_id,
                title: k.fields.katzenname ?? '(Kein Name)',
                subtitle: subtitle || undefined,
                status: k.fields.geschlecht
                  ? { key: k.fields.geschlecht.key, label: k.fields.geschlecht.label }
                  : undefined,
                icon: <IconCat size={18} className="text-primary" />,
              };
            })}
            onSelect={handleSelectKatze}
            searchPlaceholder="Katze suchen..."
            emptyIcon={<IconCat size={32} />}
            emptyText="Noch keine Katzen für diesen Kunden vorhanden."
            createLabel="Neue Katze anlegen"
            onCreateNew={() => setKatzenDialogOpen(true)}
            createDialog={
              <KatzenDialog
                open={katzenDialogOpen}
                onClose={() => setKatzenDialogOpen(false)}
                kundenList={kunden}
                defaultValues={
                  selectedKundeId
                    ? { kunde: createRecordUrl(APP_IDS.KUNDEN, selectedKundeId) }
                    : undefined
                }
                onSubmit={async (fields) => {
                  const result = await LivingAppsService.createKatzenEntry(fields);
                  await fetchAll();
                  const entries = Object.entries(result as Record<string, unknown>);
                  const firstEntry = entries[0];
                  if (firstEntry) {
                    handleSelectKatze(firstEntry[0]);
                  }
                  setKatzenDialogOpen(false);
                }}
              />
            }
          />
        </div>
      )}

      {/* Step 3: Zusatzleistungen */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <IconStar size={20} className="text-primary" />
                Zusatzleistungen auswählen
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Wähle optionale Zusatzleistungen für den Aufenthalt aus.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCurrentStep(2)} className="gap-1.5">
              <IconArrowLeft size={15} />
              Zurück
            </Button>
          </div>

          {zusatzleistungen.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <div className="mb-3 flex justify-center opacity-40">
                <IconStar size={32} />
              </div>
              <p className="text-sm">Keine Zusatzleistungen verfügbar.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zusatzleistungen.map((z: Zusatzleistungen) => {
                const isSelected = selectedZusatzleistungenIds.includes(z.record_id);
                return (
                  <button
                    key={z.record_id}
                    type="button"
                    onClick={() => toggleZusatzleistung(z.record_id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors overflow-hidden ${
                      isSelected
                        ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                        : 'border-border bg-card hover:bg-accent hover:border-primary/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${
                              isSelected ? 'bg-primary text-primary-foreground' : 'border border-muted-foreground/40'
                            }`}
                          >
                            {isSelected && <IconCheck size={12} stroke={3} />}
                          </div>
                          <span className="font-medium text-sm truncate">
                            {z.fields.leistungsname ?? '(Kein Name)'}
                          </span>
                        </div>
                        {z.fields.beschreibung && (
                          <p className="text-xs text-muted-foreground mt-1.5 ml-7 line-clamp-2">
                            {z.fields.beschreibung}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-primary shrink-0">
                        {formatPrice(z.fields.preis)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Running total */}
          <div className="rounded-xl border bg-muted/30 p-4 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {selectedZusatzleistungenIds.length} Leistung(en) ausgewählt
            </span>
            <span className="font-semibold text-foreground">
              Gesamt: {formatPrice(zusatzleistungenTotal)}
            </span>
          </div>

          <Button className="w-full" onClick={() => setCurrentStep(4)}>
            Weiter
          </Button>
        </div>
      )}

      {/* Step 4: Buchungsdetails */}
      {currentStep === 4 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <IconCalendar size={20} className="text-primary" />
                Buchungsdetails
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Füll die Details für den Aufenthalt aus.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCurrentStep(3)} className="gap-1.5">
              <IconArrowLeft size={15} />
              Zurück
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ankunftsdatum">Ankunftsdatum</Label>
              <Input
                id="ankunftsdatum"
                type="datetime-local"
                value={ankunftsdatum}
                onChange={e => setAnkunftsdatum(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="abreisedatum">Abreisedatum</Label>
              <Input
                id="abreisedatum"
                type="datetime-local"
                value={abreisedatum}
                onChange={e => setAbreisedatum(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="unterkunftstyp">Unterkunftstyp</Label>
            <select
              id="unterkunftstyp"
              value={unterkunftstyp}
              onChange={e => setUnterkunftstyp(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              <option value="">Bitte auswählen...</option>
              {unterkunftsOptions.map(opt => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notizen">Notizen</Label>
            <Textarea
              id="notizen"
              placeholder="Besonderheiten, Hinweise oder Wünsche..."
              value={notizen}
              onChange={e => setNotizen(e.target.value)}
              rows={3}
              className="w-full resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gesamtpreis">Gesamtpreis (€)</Label>
            <Input
              id="gesamtpreis"
              type="number"
              min={0}
              step={0.01}
              value={gesamtpreis}
              onChange={e => setGesamtpreis(parseFloat(e.target.value) || 0)}
              className="w-full"
            />
          </div>

          <BudgetTracker
            budget={gesamtpreis}
            booked={zusatzleistungenTotal}
            label="Zusatzleistungen vs. Gesamtpreis"
          />

          {saveError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {saveError}
            </div>
          )}

          <Button
            className="w-full"
            onClick={handleCreateBuchung}
            disabled={saving}
          >
            {saving ? 'Buchung wird erstellt...' : 'Buchung erstellen'}
          </Button>
        </div>
      )}

      {/* Step 5: Bestätigung */}
      {currentStep === 5 && (
        <div className="space-y-5">
          <div className="rounded-2xl border bg-card overflow-hidden">
            {/* Success header */}
            <div className="bg-primary/10 border-b px-6 py-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center shrink-0">
                <IconCheck size={24} className="text-primary-foreground" stroke={2.5} />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-foreground">Buchung erfolgreich erstellt!</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Die Buchung wurde gespeichert.
                  {createdBuchungId && (
                    <span className="ml-1 text-xs opacity-60">#{createdBuchungId.slice(-6)}</span>
                  )}
                </p>
              </div>
            </div>

            {/* Details */}
            <div className="px-6 py-5 space-y-4">
              {/* Kunde & Katze */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Kunde</p>
                  <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <IconUser size={15} className="text-primary shrink-0" />
                    {selectedKunde
                      ? `${selectedKunde.fields.vorname ?? ''} ${selectedKunde.fields.nachname ?? ''}`.trim()
                      : '–'}
                  </p>
                  {selectedKunde?.fields.email && (
                    <p className="text-xs text-muted-foreground truncate">{selectedKunde.fields.email}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Katze</p>
                  <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <IconCat size={15} className="text-primary shrink-0" />
                    {selectedKatze?.fields.katzenname ?? '–'}
                  </p>
                  {selectedKatze?.fields.geschlecht && (
                    <StatusBadge
                      statusKey={selectedKatze.fields.geschlecht.key}
                      label={selectedKatze.fields.geschlecht.label}
                    />
                  )}
                </div>
              </div>

              <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Ankunft</p>
                  <p className="text-sm font-semibold text-foreground">
                    {ankunftsdatum ? formatDateForDisplay(ankunftsdatum) : '–'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Abreise</p>
                  <p className="text-sm font-semibold text-foreground">
                    {abreisedatum ? formatDateForDisplay(abreisedatum) : '–'}
                  </p>
                </div>
              </div>

              {unterkunftstyp && (
                <div className="border-t pt-4 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Unterkunftstyp</p>
                  <p className="text-sm font-semibold text-foreground">
                    {unterkunftsOptions.find(o => o.key === unterkunftstyp)?.label ?? unterkunftstyp}
                  </p>
                </div>
              )}

              {selectedZusatzleistungen.length > 0 && (
                <div className="border-t pt-4 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Zusatzleistungen</p>
                  <ul className="space-y-1.5">
                    {selectedZusatzleistungen.map((z: Zusatzleistungen) => (
                      <li key={z.record_id} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <IconStar size={13} className="text-primary shrink-0" />
                          <span className="truncate">{z.fields.leistungsname ?? '–'}</span>
                        </span>
                        <span className="font-medium shrink-0 ml-3">{formatPrice(z.fields.preis)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t pt-4 flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Gesamtpreis</p>
                <p className="text-xl font-bold text-primary">{formatPrice(gesamtpreis)}</p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="outline" className="flex-1 gap-2" onClick={handleReset}>
              <IconRefresh size={16} />
              Weitere Buchung
            </Button>
            <Button asChild className="flex-1">
              <a href="#/buchungen">Zur Buchungsübersicht</a>
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}

import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichKatzen, enrichBuchungen } from '@/lib/enrich';
import type { EnrichedBuchungen } from '@/types/enriched';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BuchungenDialog } from '@/components/dialogs/BuchungenDialog';
import { KatzenDialog } from '@/components/dialogs/KatzenDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconCat, IconCalendar,
  IconUsers, IconClipboardList, IconStar, IconHome,
  IconChevronLeft, IconChevronRight,
} from '@tabler/icons-react';
import { format, parseISO, isToday, isBefore, isAfter, addDays, startOfDay } from 'date-fns';
import { de } from 'date-fns/locale';

const APPGROUP_ID = '6a0c950dad09919e4c7940a2';
const REPAIR_ENDPOINT = '/claude/build/repair';

type DialogMode =
  | { type: 'none' }
  | { type: 'buchung-create'; defaultKatzeId?: string; defaultKundeId?: string }
  | { type: 'buchung-edit'; record: EnrichedBuchungen }
  | { type: 'katze-create' }
  | { type: 'buchung-delete'; record: EnrichedBuchungen };

export default function DashboardOverview() {
  const {
    kunden, katzen, zusatzleistungen, buchungen,
    kundenMap, katzenMap, zusatzleistungenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedKatzen = enrichKatzen(katzen, { kundenMap });
  const enrichedBuchungen = enrichBuchungen(buchungen, { kundenMap, katzenMap, zusatzleistungenMap });

  const [dialog, setDialog] = useState<DialogMode>({ type: 'none' });
  const [calendarOffset, setCalendarOffset] = useState(0); // days offset from today

  const today = startOfDay(new Date());

  // Compute stats
  const aktuelleGaeste = useMemo(() => {
    return enrichedBuchungen.filter(b => {
      const ankunft = b.fields.ankunftsdatum ? startOfDay(parseISO(b.fields.ankunftsdatum)) : null;
      const abreise = b.fields.abreisedatum ? startOfDay(parseISO(b.fields.abreisedatum)) : null;
      if (!ankunft || !abreise) return false;
      return !isAfter(ankunft, today) && !isBefore(abreise, today);
    });
  }, [enrichedBuchungen, today]);

  const heuteAnreisend = useMemo(() => {
    return enrichedBuchungen.filter(b => {
      const ankunft = b.fields.ankunftsdatum ? startOfDay(parseISO(b.fields.ankunftsdatum)) : null;
      return ankunft && isToday(ankunft);
    });
  }, [enrichedBuchungen]);

  const heuteAbreisend = useMemo(() => {
    return enrichedBuchungen.filter(b => {
      const abreise = b.fields.abreisedatum ? startOfDay(parseISO(b.fields.abreisedatum)) : null;
      return abreise && isToday(abreise);
    });
  }, [enrichedBuchungen]);

  const gesamtumsatz = useMemo(() => {
    return buchungen.reduce((sum, b) => sum + (b.fields.gesamtpreis ?? 0), 0);
  }, [buchungen]);

  // 7-day calendar view
  const calendarDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(today, i + calendarOffset));
  }, [today, calendarOffset]);

  const getBuchungenForDay = (day: Date) => {
    return enrichedBuchungen.filter(b => {
      const ankunft = b.fields.ankunftsdatum ? startOfDay(parseISO(b.fields.ankunftsdatum)) : null;
      const abreise = b.fields.abreisedatum ? startOfDay(parseISO(b.fields.abreisedatum)) : null;
      if (!ankunft || !abreise) return false;
      return !isAfter(ankunft, day) && !isBefore(abreise, day);
    });
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const getUnterkunftColor = (typ?: { key: string; label: string }) => {
    if (!typ) return 'bg-muted text-muted-foreground';
    switch (typ.key) {
      case 'deluxe_suite': return 'bg-amber-100 text-amber-800 border border-amber-200';
      case 'komfortbox': return 'bg-indigo-100 text-indigo-800 border border-indigo-200';
      case 'standardbox': return 'bg-slate-100 text-slate-700 border border-slate-200';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-6">
      {/* Intent Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <a
          href="#/intents/neue-buchung"
          className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 overflow-hidden"
        >
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <IconCalendar size={18} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm truncate">Neue Buchung</div>
            <div className="text-xs text-muted-foreground truncate">Kunde → Katze → Leistungen → Details</div>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Übersicht</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {format(today, 'EEEE, dd. MMMM yyyy', { locale: de })}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'katze-create' })}>
            <IconCat size={15} className="shrink-0 mr-1.5" />
            <span className="hidden sm:inline">Neue Katze</span>
            <span className="sm:hidden">Katze</span>
          </Button>
          <Button size="sm" onClick={() => setDialog({ type: 'buchung-create' })}>
            <IconPlus size={15} className="shrink-0 mr-1.5" />
            <span className="hidden sm:inline">Neue Buchung</span>
            <span className="sm:hidden">Buchung</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Aktuelle Gäste"
          value={String(aktuelleGaeste.length)}
          description="Katzen vor Ort"
          icon={<IconCat size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Anreise heute"
          value={String(heuteAnreisend.length)}
          description="Erwartete Ankünfte"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Abreise heute"
          value={String(heuteAbreisend.length)}
          description="Abholungen heute"
          icon={<IconHome size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Umsatz gesamt"
          value={gesamtumsatz > 0 ? formatCurrency(gesamtumsatz) : '—'}
          description={`${buchungen.length} Buchungen`}
          icon={<IconStar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Today's Activity */}
      {(heuteAnreisend.length > 0 || heuteAbreisend.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {heuteAnreisend.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center shrink-0">
                  <IconCalendar size={13} className="text-white" />
                </div>
                <span className="font-semibold text-green-800 text-sm">Anreise heute</span>
                <Badge variant="secondary" className="ml-auto bg-green-100 text-green-800 border-0">{heuteAnreisend.length}</Badge>
              </div>
              <div className="space-y-2">
                {heuteAnreisend.map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-green-100">
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{b.katzeName || '—'}</div>
                      <div className="text-xs text-muted-foreground truncate">{b.kundeName}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {b.fields.unterkunftstyp && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${getUnterkunftColor(b.fields.unterkunftstyp)}`}>
                          {b.fields.unterkunftstyp.label}
                        </span>
                      )}
                      <button
                        onClick={() => setDialog({ type: 'buchung-edit', record: b })}
                        className="p-1 rounded-lg hover:bg-green-100 transition-colors"
                        title="Bearbeiten"
                      >
                        <IconPencil size={14} className="text-green-700" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {heuteAbreisend.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
                  <IconHome size={13} className="text-white" />
                </div>
                <span className="font-semibold text-orange-800 text-sm">Abreise heute</span>
                <Badge variant="secondary" className="ml-auto bg-orange-100 text-orange-800 border-0">{heuteAbreisend.length}</Badge>
              </div>
              <div className="space-y-2">
                {heuteAbreisend.map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-orange-100">
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{b.katzeName || '—'}</div>
                      <div className="text-xs text-muted-foreground truncate">{b.kundeName}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {b.fields.unterkunftstyp && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${getUnterkunftColor(b.fields.unterkunftstyp)}`}>
                          {b.fields.unterkunftstyp.label}
                        </span>
                      )}
                      <button
                        onClick={() => setDialog({ type: 'buchung-edit', record: b })}
                        className="p-1 rounded-lg hover:bg-orange-100 transition-colors"
                        title="Bearbeiten"
                      >
                        <IconPencil size={14} className="text-orange-700" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7-Day Calendar */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <IconCalendar size={17} className="text-muted-foreground shrink-0" />
            <span className="font-semibold text-sm">7-Tage-Übersicht</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0"
              onClick={() => setCalendarOffset(o => o - 7)}
            >
              <IconChevronLeft size={15} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => setCalendarOffset(0)}
            >
              Heute
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0"
              onClick={() => setCalendarOffset(o => o + 7)}
            >
              <IconChevronRight size={15} />
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid grid-cols-7 min-w-[560px]">
            {calendarDays.map((day, idx) => {
              const dayBuchungen = getBuchungenForDay(day);
              const isCurrentDay = isToday(day);
              return (
                <div
                  key={idx}
                  className={`border-r border-border last:border-r-0 ${isCurrentDay ? 'bg-primary/5' : ''}`}
                >
                  <div className={`text-center py-2 px-1 border-b border-border ${isCurrentDay ? 'bg-primary/10' : ''}`}>
                    <div className="text-xs text-muted-foreground">{format(day, 'EEE', { locale: de })}</div>
                    <div className={`text-sm font-semibold mt-0.5 ${isCurrentDay ? 'text-primary' : 'text-foreground'}`}>
                      {format(day, 'd', { locale: de })}
                    </div>
                    <div className="text-xs text-muted-foreground">{format(day, 'MMM', { locale: de })}</div>
                  </div>
                  <div className="p-1 min-h-[80px] space-y-1">
                    {dayBuchungen.length === 0 ? (
                      <button
                        onClick={() => setDialog({ type: 'buchung-create' })}
                        className="w-full h-full min-h-[60px] flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                        title="Buchung erstellen"
                      >
                        <IconPlus size={13} className="text-muted-foreground" />
                      </button>
                    ) : (
                      dayBuchungen.map(b => (
                        <button
                          key={b.record_id}
                          onClick={() => setDialog({ type: 'buchung-edit', record: b })}
                          className={`w-full text-left rounded-lg px-1.5 py-1 text-xs transition-opacity hover:opacity-80 ${getUnterkunftColor(b.fields.unterkunftstyp)}`}
                          title={`${b.katzeName} (${b.kundeName})`}
                        >
                          <div className="font-medium truncate">{b.katzeName || '?'}</div>
                          <div className="truncate opacity-75">{b.kundeName}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-3 px-4 py-2 border-t border-border text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-200 border border-amber-300"></span>Deluxe-Suite</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-indigo-200 border border-indigo-300"></span>Komfortbox</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-slate-200 border border-slate-300"></span>Standardbox</span>
        </div>
      </div>

      {/* Aktuelle Gäste Liste */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <IconCat size={17} className="text-muted-foreground shrink-0" />
            <span className="font-semibold text-sm">Aktuell vor Ort</span>
            <Badge variant="secondary" className="text-xs">{aktuelleGaeste.length}</Badge>
          </div>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setDialog({ type: 'buchung-create' })}>
            <IconPlus size={13} className="mr-1" />Buchung
          </Button>
        </div>
        {aktuelleGaeste.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <IconCat size={40} className="text-muted-foreground" stroke={1.5} />
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">Keine Gäste aktuell</p>
              <p className="text-xs text-muted-foreground mt-1">Erstelle eine Buchung, um Katzen einzuchecken.</p>
            </div>
            <Button size="sm" onClick={() => setDialog({ type: 'buchung-create' })}>
              <IconPlus size={13} className="mr-1.5" />Neue Buchung
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {aktuelleGaeste.map(b => {
              const katzeRecord = b.fields.katze ? katzenMap.get(extractRecordId(b.fields.katze) ?? '') : undefined;
              return (
                <div key={b.record_id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <IconCat size={18} className="text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm truncate">{b.katzeName || '—'}</span>
                      {katzeRecord?.fields.rasse && (
                        <span className="text-xs text-muted-foreground truncate">{katzeRecord.fields.rasse}</span>
                      )}
                      {b.fields.unterkunftstyp && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${getUnterkunftColor(b.fields.unterkunftstyp)}`}>
                          {b.fields.unterkunftstyp.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <IconUsers size={11} className="shrink-0" />{b.kundeName}
                      </span>
                      <span className="flex items-center gap-1">
                        <IconCalendar size={11} className="shrink-0" />
                        {formatDate(b.fields.ankunftsdatum)} – {formatDate(b.fields.abreisedatum)}
                      </span>
                      {b.fields.gesamtpreis != null && (
                        <span className="flex items-center gap-1">
                          <IconClipboardList size={11} className="shrink-0" />{formatCurrency(b.fields.gesamtpreis)}
                        </span>
                      )}
                    </div>
                    {b.fields.notizen && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{b.fields.notizen}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setDialog({ type: 'buchung-edit', record: b })}
                      className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                      title="Bearbeiten"
                    >
                      <IconPencil size={14} className="text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => setDialog({ type: 'buchung-delete', record: b })}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors"
                      title="Löschen"
                    >
                      <IconTrash size={14} className="text-muted-foreground" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Alle Buchungen */}
      {enrichedBuchungen.length > aktuelleGaeste.length && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <IconClipboardList size={17} className="text-muted-foreground shrink-0" />
              <span className="font-semibold text-sm">Alle Buchungen</span>
              <Badge variant="secondary" className="text-xs">{enrichedBuchungen.length}</Badge>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Katze</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Kunde</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Ankunft</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Abreise</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Unterkunft</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Preis</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {enrichedBuchungen.map(b => {
                  const ankunft = b.fields.ankunftsdatum ? startOfDay(parseISO(b.fields.ankunftsdatum)) : null;
                  const abreise = b.fields.abreisedatum ? startOfDay(parseISO(b.fields.abreisedatum)) : null;
                  const isActive = ankunft && abreise && !isAfter(ankunft, today) && !isBefore(abreise, today);
                  const isPast = abreise && isBefore(abreise, today);
                  return (
                    <tr key={b.record_id} className={`hover:bg-muted/30 transition-colors ${isPast ? 'opacity-60' : ''}`}>
                      <td className="px-4 py-3 font-medium truncate max-w-[120px]">
                        <div className="flex items-center gap-1.5">
                          {isActive && <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500 shrink-0"></span>}
                          <span className="truncate">{b.katzeName || '—'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground truncate max-w-[120px]">{b.kundeName}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(b.fields.ankunftsdatum)}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(b.fields.abreisedatum)}</td>
                      <td className="px-4 py-3">
                        {b.fields.unterkunftstyp ? (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${getUnterkunftColor(b.fields.unterkunftstyp)}`}>
                            {b.fields.unterkunftstyp.label}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {b.fields.gesamtpreis != null ? formatCurrency(b.fields.gesamtpreis) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button
                            onClick={() => setDialog({ type: 'buchung-edit', record: b })}
                            className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                            title="Bearbeiten"
                          >
                            <IconPencil size={13} className="text-muted-foreground" />
                          </button>
                          <button
                            onClick={() => setDialog({ type: 'buchung-delete', record: b })}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors"
                            title="Löschen"
                          >
                            <IconTrash size={13} className="text-muted-foreground" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <BuchungenDialog
        open={dialog.type === 'buchung-create'}
        onClose={() => setDialog({ type: 'none' })}
        onSubmit={async (fields) => {
          await LivingAppsService.createBuchungenEntry(fields);
          fetchAll();
        }}
        defaultValues={
          dialog.type === 'buchung-create' && dialog.defaultKatzeId
            ? { katze: createRecordUrl(APP_IDS.KATZEN, dialog.defaultKatzeId) }
            : dialog.type === 'buchung-create' && dialog.defaultKundeId
            ? { kunde: createRecordUrl(APP_IDS.KUNDEN, dialog.defaultKundeId) }
            : undefined
        }
        kundenList={kunden}
        katzenList={katzen}
        zusatzleistungenList={zusatzleistungen}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />

      <BuchungenDialog
        open={dialog.type === 'buchung-edit'}
        onClose={() => setDialog({ type: 'none' })}
        onSubmit={async (fields) => {
          if (dialog.type !== 'buchung-edit') return;
          await LivingAppsService.updateBuchungenEntry(dialog.record.record_id, fields);
          fetchAll();
        }}
        defaultValues={dialog.type === 'buchung-edit' ? dialog.record.fields : undefined}
        kundenList={kunden}
        katzenList={katzen}
        zusatzleistungenList={zusatzleistungen}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />

      <KatzenDialog
        open={dialog.type === 'katze-create'}
        onClose={() => setDialog({ type: 'none' })}
        onSubmit={async (fields) => {
          await LivingAppsService.createKatzenEntry(fields);
          fetchAll();
        }}
        defaultValues={undefined}
        kundenList={kunden}
        enablePhotoScan={AI_PHOTO_SCAN['Katzen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Katzen']}
      />

      <ConfirmDialog
        open={dialog.type === 'buchung-delete'}
        title="Buchung löschen"
        description={
          dialog.type === 'buchung-delete'
            ? `Buchung für "${dialog.record.katzeName}" wirklich löschen?`
            : 'Buchung wirklich löschen?'
        }
        onConfirm={async () => {
          if (dialog.type !== 'buchung-delete') return;
          await LivingAppsService.deleteBuchungenEntry(dialog.record.record_id);
          setDialog({ type: 'none' });
          fetchAll();
        }}
        onClose={() => setDialog({ type: 'none' })}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}

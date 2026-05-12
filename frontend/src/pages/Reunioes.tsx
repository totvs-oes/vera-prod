import { useState, useMemo, useEffect } from 'react';
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday,
  addMonths, subMonths, addWeeks, subWeeks, parseISO,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CalendarDays, List, X, User, ArrowUpRight, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/AppLayout';
import { usePipeline } from '@/context/PipelineContext';
import { apiGetAllMeetingHistory, MeetingEvent } from '@/lib/api';
import { cn } from '@/lib/utils';

// ── helpers ────────────────────────────────────────────────────────────────────

const TEMP_STYLE: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  quente: { bg: 'bg-red-500',    border: 'border-red-600',    text: 'text-white', dot: 'bg-red-500' },
  morno:  { bg: 'bg-amber-400',  border: 'border-amber-500',  text: 'text-white', dot: 'bg-amber-400' },
  frio:   { bg: 'bg-blue-400',   border: 'border-blue-500',   text: 'text-white', dot: 'bg-blue-400' },
};
const DEFAULT_STYLE = { bg: 'bg-primary', border: 'border-primary/80', text: 'text-primary-foreground', dot: 'bg-primary' };

function tempStyle(ev: MeetingEvent) { return TEMP_STYLE[ev.temperature] ?? DEFAULT_STYLE; }

const WEEK_DAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const HOURS = Array.from({ length: 13 }, (_, i) => i + 7); // 7h → 19h

// ── detail panel ──────────────────────────────────────────────────────────────

function MeetingDetail({ ev, onClose }: { ev: MeetingEvent; onClose: () => void }) {
  const navigate = useNavigate();
  const ts = tempStyle(ev);
  const dateStr = format(parseISO(ev.date), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  return (
    <div className="flex flex-col h-full">
      <div className={cn('px-5 py-4 flex items-start justify-between gap-2', ts.bg)}>
        <div className="flex-1 min-w-0">
          <p className={cn('text-[11px] font-semibold uppercase tracking-widest opacity-80', ts.text)}>Reunião</p>
          <p className={cn('text-base font-bold mt-0.5 truncate', ts.text)}>{ev.clientName}</p>
          {ev.nomeFantasia && <p className={cn('text-xs opacity-75 truncate', ts.text)}>{ev.nomeFantasia}</p>}
        </div>
        <button onClick={onClose} className={cn('shrink-0 p-1 rounded hover:opacity-70 transition-opacity', ts.text)}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Data</p>
          <p className="text-sm text-foreground capitalize">{dateStr}</p>
        </div>

        {ev.responsible && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Responsável</p>
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-muted-foreground" />
              <p className="text-sm text-foreground">{ev.responsible}</p>
            </div>
          </div>
        )}

        {ev.fastAssessmentResponsible && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Resp. Fast Assessment</p>
            <p className="text-sm text-foreground">{ev.fastAssessmentResponsible}</p>
          </div>
        )}

        {ev.comment && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Comentário</p>
            <p className="text-sm text-foreground leading-relaxed">{ev.comment}</p>
          </div>
        )}

        {ev.nextStep && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Próximo Passo</p>
            <p className="text-sm text-foreground leading-relaxed">{ev.nextStep}</p>
          </div>
        )}

        {ev.notes && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Notas</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{ev.notes}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Temperatura</p>
            <div className="flex items-center gap-1.5">
              <span className={cn('w-2 h-2 rounded-full', tempStyle(ev).dot)} />
              <span className="text-sm text-foreground capitalize">{ev.temperature}</span>
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Tecnologia</p>
            <span className="text-sm text-foreground">{ev.technology}</span>
          </div>
        </div>
      </div>

      <div className="px-5 py-3 border-t border-border">
        <button
          onClick={() => navigate('/pipeline', { state: { openCardId: ev.cardId } })}
          className="flex items-center gap-1.5 text-xs text-primary hover:underline underline-offset-2"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
          Ver no Pipeline
        </button>
      </div>
    </div>
  );
}

// ── month view ─────────────────────────────────────────────────────────────────

function MonthView({ currentDate, events, onSelect }: {
  currentDate: Date;
  events: MeetingEvent[];
  onSelect: (e: MeetingEvent) => void;
}) {
  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 0 });
    const end   = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  const byDay = useMemo(() => {
    const map = new Map<string, MeetingEvent[]>();
    events.forEach(ev => {
      const key = ev.date.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    });
    return map;
  }, [events]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="grid grid-cols-7 border-b border-border shrink-0">
        {WEEK_DAYS_SHORT.map(d => (
          <div key={d} className="py-2 text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 flex-1" style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(100px, 1fr))` }}>
        {days.map((day, i) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayEvents = byDay.get(key) ?? [];
          const inMonth = isSameMonth(day, currentDate);
          const today = isToday(day);

          return (
            <div
              key={i}
              className={cn(
                'border-b border-r border-border p-1.5 flex flex-col gap-1 overflow-hidden',
                !inMonth && 'bg-muted/20',
              )}
            >
              <div className="flex items-center justify-end">
                <span className={cn(
                  'text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full',
                  today ? 'bg-primary text-primary-foreground font-bold' : '',
                  !today && inMonth ? 'text-foreground' : '',
                  !today && !inMonth ? 'text-muted-foreground/50' : '',
                )}>
                  {format(day, 'd')}
                </span>
              </div>

              <div className="space-y-0.5 overflow-hidden">
                {dayEvents.slice(0, 3).map(ev => {
                  const ts = tempStyle(ev);
                  return (
                    <button
                      key={ev.id}
                      onClick={() => onSelect(ev)}
                      className={cn('w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate transition-opacity hover:opacity-80', ts.bg, ts.text)}
                    >
                      {ev.clientName}
                    </button>
                  );
                })}
                {dayEvents.length > 3 && (
                  <p className="text-[10px] text-muted-foreground px-1">+{dayEvents.length - 3} mais</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── week view ──────────────────────────────────────────────────────────────────

function WeekView({ currentDate, events, onSelect }: {
  currentDate: Date;
  events: MeetingEvent[];
  onSelect: (e: MeetingEvent) => void;
}) {
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end: endOfWeek(currentDate, { weekStartsOn: 0 }) });
  }, [currentDate]);

  const byDay = useMemo(() => {
    const map = new Map<string, MeetingEvent[]>();
    events.forEach(ev => {
      const key = ev.date.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    });
    return map;
  }, [events]);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="grid shrink-0 border-b border-border" style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
        <div />
        {weekDays.map((day, i) => {
          const today = isToday(day);
          return (
            <div key={i} className="py-2 flex flex-col items-center gap-0.5 border-l border-border">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{WEEK_DAYS_SHORT[i]}</span>
              <span className={cn('text-sm font-bold w-8 h-8 flex items-center justify-center rounded-full', today ? 'bg-primary text-primary-foreground' : 'text-foreground')}>
                {format(day, 'd')}
              </span>
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-b border-border" style={{ gridTemplateColumns: '52px repeat(7, 1fr)', display: 'grid' }}>
        <div className="flex items-center justify-end pr-2 py-1">
          <span className="text-[9px] text-muted-foreground uppercase tracking-wide">Dia</span>
        </div>
        {weekDays.map((day, i) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayEvents = byDay.get(key) ?? [];
          return (
            <div key={i} className="border-l border-border py-1 px-1 space-y-0.5 min-h-[32px]">
              {dayEvents.map(ev => {
                const ts = tempStyle(ev);
                return (
                  <button
                    key={ev.id}
                    onClick={() => onSelect(ev)}
                    className={cn('w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate hover:opacity-80 transition-opacity', ts.bg, ts.text)}
                  >
                    {ev.clientName}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto">
        <div style={{ gridTemplateColumns: '52px repeat(7, 1fr)', display: 'grid' }}>
          {HOURS.map(h => (
            <>
              <div key={`label-${h}`} className="flex items-start justify-end pr-2 pt-0.5 h-14">
                <span className="text-[10px] text-muted-foreground">{`${String(h).padStart(2, '0')}:00`}</span>
              </div>
              {weekDays.map((_, di) => (
                <div key={`slot-${h}-${di}`} className="border-l border-b border-border h-14" />
              ))}
            </>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── agenda view ────────────────────────────────────────────────────────────────

function AgendaView({ events, onSelect }: {
  events: MeetingEvent[];
  onSelect: (e: MeetingEvent) => void;
}) {
  const grouped = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    const map = new Map<string, MeetingEvent[]>();
    sorted.forEach(ev => {
      const key = ev.date.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    });
    return [...map.entries()].map(([date, evs]) => ({ date, evs }));
  }, [events]);

  if (grouped.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 text-muted-foreground gap-3 py-20">
        <CalendarDays className="w-12 h-12 opacity-20" />
        <p className="text-sm">Nenhuma reunião encontrada</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto py-4 space-y-6">
        {grouped.map(({ date, evs }) => {
          const d = parseISO(date);
          const today = isToday(d);
          const isPast = d < new Date(new Date().toDateString());
          return (
            <div key={date} className="flex gap-6">
              <div className="w-24 shrink-0 text-right pt-1">
                <p className={cn('text-xs font-semibold', today ? 'text-primary' : 'text-muted-foreground')}>
                  {format(d, 'EEE', { locale: ptBR }).toUpperCase()}
                </p>
                <p className={cn('text-2xl font-bold leading-none', today ? 'text-primary' : isPast ? 'text-muted-foreground/60' : 'text-foreground')}>
                  {format(d, 'd')}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{format(d, 'MMM', { locale: ptBR })}</p>
              </div>

              <div className="flex-1 space-y-2">
                {evs.map(ev => {
                  const ts = tempStyle(ev);
                  return (
                    <button
                      key={ev.id}
                      onClick={() => onSelect(ev)}
                      className={cn('w-full text-left rounded-xl p-3 border-l-4 bg-card hover:bg-muted/30 transition-colors shadow-sm', ts.border)}
                    >
                      <p className="text-sm font-semibold text-foreground">{ev.clientName}</p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        {ev.responsible && (
                          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <User className="w-3 h-3" />{ev.responsible}
                          </span>
                        )}
                        <span className={cn('text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full', ts.bg, ts.text)}>
                          {ev.temperature}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{ev.technology}</span>
                      </div>
                      {ev.nextStep && (
                        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-1">{ev.nextStep}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────

type View = 'month' | 'week' | 'agenda';

export default function Reunioes() {
  const { cards, loading } = usePipeline();
  const [current, setCurrent] = useState(new Date());
  const [view, setView] = useState<View>('month');
  const [selected, setSelected] = useState<MeetingEvent | null>(null);
  const [search, setSearch] = useState('');
  const [historyEvents, setHistoryEvents] = useState<MeetingEvent[]>([]);

  useEffect(() => {
    apiGetAllMeetingHistory().then(setHistoryEvents).catch(() => {});
  }, []);

  // Combine current lastContactAt + all history entries, deduplicated by cardId+date
  const allEvents = useMemo(() => {
    const seen = new Set<string>();
    const result: MeetingEvent[] = [];

    // History events first (they include all past and future scheduled dates)
    historyEvents.forEach(ev => {
      const key = `${ev.cardId}:${ev.date}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(ev);
      }
    });

    // Current lastContactAt for each card (may not be in history yet if just saved)
    cards.forEach(c => {
      if (!c.lastContactAt) return;
      const date = c.lastContactAt.slice(0, 10);
      const key = `${c.id}:${date}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({
          id: `current-${c.id}`,
          cardId: c.id,
          date,
          clientName: c.clientName,
          nomeFantasia: c.nomeFantasia,
          temperature: c.temperature,
          technology: c.technology ?? '',
          responsible: c.responsible,
          nextStep: c.nextStep,
          notes: c.notes,
          fastAssessmentResponsible: c.fastAssessmentResponsible,
        });
      }
    });

    return result;
  }, [cards, historyEvents]);

  const events = useMemo(() => {
    if (!search.trim()) return allEvents;
    const q = search.toLowerCase();
    return allEvents.filter(ev =>
      ev.clientName.toLowerCase().includes(q) ||
      (ev.nomeFantasia ?? '').toLowerCase().includes(q)
    );
  }, [allEvents, search]);

  const goBack = () => {
    if (view === 'week') setCurrent(d => subWeeks(d, 1));
    else setCurrent(d => subMonths(d, 1));
  };
  const goForward = () => {
    if (view === 'week') setCurrent(d => addWeeks(d, 1));
    else setCurrent(d => addMonths(d, 1));
  };
  const goToday = () => setCurrent(new Date());

  const headerLabel = useMemo(() => {
    if (view === 'week') {
      const s = startOfWeek(current, { weekStartsOn: 0 });
      const e = endOfWeek(current, { weekStartsOn: 0 });
      if (s.getMonth() === e.getMonth())
        return format(s, 'MMMM yyyy', { locale: ptBR });
      return `${format(s, 'MMM', { locale: ptBR })} – ${format(e, 'MMM yyyy', { locale: ptBR })}`;
    }
    return format(current, 'MMMM yyyy', { locale: ptBR });
  }, [current, view]);

  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-44px)]">
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* Toolbar */}
          <div className="flex items-center gap-3 px-5 py-3 border-b border-border bg-card/50 shrink-0">
            <button
              onClick={goToday}
              className="px-3 h-8 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              Hoje
            </button>

            <div className="flex items-center gap-1">
              <button onClick={goBack} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={goForward} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <h2 className="text-sm font-semibold text-foreground capitalize flex-1">{headerLabel}</h2>

            <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
              {([
                { key: 'month',  label: 'Mês' },
                { key: 'week',   label: 'Semana' },
                { key: 'agenda', label: 'Agenda' },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setView(key)}
                  className={cn(
                    'px-3 h-7 rounded-md text-xs font-medium transition-colors',
                    view === key ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar cliente…"
                className="h-8 pl-8 pr-3 rounded-md border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring w-44"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {!loading && (
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {events.length} reuniã{events.length !== 1 ? 'ões' : 'o'}
              </span>
            )}
          </div>

          {/* Calendar body */}
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Carregando…</div>
          ) : view === 'month' ? (
            <MonthView currentDate={current} events={events} onSelect={setSelected} />
          ) : view === 'week' ? (
            <WeekView currentDate={current} events={events} onSelect={setSelected} />
          ) : (
            <AgendaView events={events} onSelect={setSelected} />
          )}
        </div>

        {/* Detail panel */}
        <div className={cn(
          'shrink-0 border-l border-border bg-card flex flex-col transition-all duration-200 overflow-hidden',
          selected ? 'w-72' : 'w-0'
        )}>
          {selected && (
            <MeetingDetail ev={selected} onClose={() => setSelected(null)} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}

import { useMemo, useState, useRef, useEffect } from 'react';
import { Bell, AlertTriangle, CalendarX, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePipeline } from '@/context/PipelineContext';
import { PipelineCard, isSaleOverdue } from '@/types/pipeline';
import { useNavigate } from 'react-router-dom';

type NotifKind = 'meeting' | 'sale' | 'stale';

interface Notification {
  id: string;
  kind: NotifKind;
  clientName: string;
  cardId: string;
}

const STALE_DAYS = 7;
const FINISHED_KEYWORDS = ['finaliz', 'cancelad', 'concluíd', 'encerrad', 'perdid', 'ganho'];

function isFinishedColumn(name: string) {
  const lower = name.toLowerCase();
  return FINISHED_KEYWORDS.some(kw => lower.includes(kw));
}

function isOverdueMeeting(card: PipelineCard): boolean {
  if (!card.lastContactAt) return false;
  const d = new Date(card.lastContactAt.slice(0, 10) + 'T00:00:00');
  return d < new Date(new Date().toDateString());
}

function isStale(card: PipelineCard): boolean {
  const diff = Date.now() - new Date(card.updatedAt).getTime();
  return diff > STALE_DAYS * 24 * 60 * 60 * 1000;
}

const KIND_META: Record<NotifKind, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  meeting: { icon: CalendarX,    color: 'text-amber-500', bg: 'bg-amber-50',  label: 'Reunião vencida' },
  sale:    { icon: AlertTriangle, color: 'text-rose-500',  bg: 'bg-rose-50',   label: 'Venda expirada' },
  stale:   { icon: Clock,         color: 'text-blue-400',  bg: 'bg-blue-50',   label: `Sem atualização (${STALE_DAYS}d)` },
};

export function NotificationBell() {
  const { cards, columns } = usePipeline();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  const finishedColumnIds = useMemo(
    () => new Set(columns.filter(c => isFinishedColumn(c.name)).map(c => c.id)),
    [columns]
  );

  const allNotifications = useMemo<Notification[]>(() => {
    const list: Notification[] = [];
    for (const card of cards) {
      if (finishedColumnIds.has(card.columnId)) continue;
      if (isOverdueMeeting(card))
        list.push({ id: `meet-${card.id}`, kind: 'meeting', clientName: card.clientName, cardId: card.id });
      if (isSaleOverdue(card))
        list.push({ id: `sale-${card.id}`, kind: 'sale', clientName: card.clientName, cardId: card.id });
      if (isStale(card))
        list.push({ id: `stale-${card.id}`, kind: 'stale', clientName: card.clientName, cardId: card.id });
    }
    return list;
  }, [cards, finishedColumnIds]);

  const notifications = useMemo(
    () => allNotifications.filter(n => !dismissed.has(n.id)),
    [allNotifications, dismissed]
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const dismiss = (id: string) => setDismissed(prev => new Set([...prev, id]));

  const handleClick = (n: Notification) => {
    dismiss(n.id);
    navigate('/pipeline');
    setOpen(false);
  };

  const dismissAll = () => {
    setDismissed(new Set(allNotifications.map(n => n.id)));
    setOpen(false);
  };

  const count = notifications.length;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={cn(
          'relative flex items-center justify-center w-8 h-8 rounded-md transition-colors',
          open ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
        title="Notificações"
      >
        <Bell className="w-4 h-4" />
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 bg-popover border border-border rounded-xl shadow-xl w-80">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-sm font-semibold text-foreground">
              Notificações {count > 0 && <span className="text-muted-foreground font-normal">({count})</span>}
            </span>
            <div className="flex items-center gap-2">
              {count > 0 && (
                <button
                  onClick={dismissAll}
                  className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Limpar todas
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <Bell className="w-7 h-7 opacity-20" />
                <p className="text-xs">Nenhuma notificação</p>
              </div>
            ) : (
              notifications.map(n => {
                const meta = KIND_META[n.kind];
                const Icon = meta.icon;
                return (
                  <div key={n.id} className="flex items-center gap-1 pr-2 hover:bg-muted/50 transition-colors group">
                    <button
                      onClick={() => handleClick(n)}
                      className="flex items-start gap-3 px-4 py-3 text-left flex-1 min-w-0"
                    >
                      <span className={cn('mt-0.5 shrink-0 p-1.5 rounded-md', meta.bg)}>
                        <Icon className={cn('w-3.5 h-3.5', meta.color)} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-[11px] font-semibold uppercase tracking-wide', meta.color)}>{meta.label}</p>
                        <p className="text-xs text-foreground truncate">{n.clientName}</p>
                      </div>
                    </button>
                    <button
                      onClick={() => dismiss(n.id)}
                      className="shrink-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-all p-1 rounded"
                      title="Dispensar"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-border">
              <button
                onClick={() => { navigate('/pipeline'); setOpen(false); }}
                className="text-xs text-primary hover:underline underline-offset-2"
              >
                Ver pipeline completo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

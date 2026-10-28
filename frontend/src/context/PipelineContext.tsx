import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import {
  apiGetPipelineColumns,
  apiGetPipelineCards,
  apiCreatePipelineCard,
  apiUpdatePipelineCard,
  apiDeletePipelineCard,
  apiCreatePipelineColumn,
  apiUpdatePipelineColumn,
  apiDeletePipelineColumn,
} from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';

interface PipelineContextType {
  columns: PipelineColumn[];
  cards: PipelineCard[];
  loading: boolean;
  refresh: () => Promise<void>;
  createCard: (data: Partial<PipelineCard>) => Promise<PipelineCard | null>;
  updateCard: (id: string, data: Partial<PipelineCard>) => Promise<PipelineCard | null>;
  moveCard: (cardId: string, newColumnId: string, newPosition: number) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;
  createColumn: (data: { name: string; color?: string; blockKey: string }) => Promise<PipelineColumn | null>;
  updateColumn: (id: string, data: Partial<PipelineColumn>) => Promise<void>;
  deleteColumn: (id: string) => Promise<boolean>;
  reorderColumns: (orderedIds: string[]) => Promise<void>;
  setCards: React.Dispatch<React.SetStateAction<PipelineCard[]>>;
  setColumns: React.Dispatch<React.SetStateAction<PipelineColumn[]>>;
}

const PipelineContext = createContext<PipelineContextType | null>(null);

export function PipelineProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [columns, setColumns] = useState<PipelineColumn[]>([]);
  const [cards, setCards] = useState<PipelineCard[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [cols, cds] = await Promise.all([apiGetPipelineColumns(), apiGetPipelineCards()]);
      setColumns(cols);
      setCards(cds);
    } catch {
      toast.error('Erro ao carregar pipeline');
    } finally {
      setLoading(false);
    }
  }, []);

  // Carrega o pipeline atrelado à autenticação: busca quando há token (login ou reidratação) e
  // limpa ao sair. Antes isto rodava uma única vez na montagem — que acontece na tela de login,
  // antes do token existir —, então os dados só vinham após um F5.
  useEffect(() => {
    if (token) {
      refresh();
    } else {
      setColumns([]);
      setCards([]);
      setLoading(false);
    }
  }, [token, refresh]);

  const createCard = useCallback(async (data: Partial<PipelineCard>): Promise<PipelineCard | null> => {
    try {
      const card = await apiCreatePipelineCard(data as Record<string, unknown>);
      setCards(prev => [...prev, card]);
      return card;
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao criar card');
      return null;
    }
  }, []);

  const updateCard = useCallback(async (id: string, data: Partial<PipelineCard>): Promise<PipelineCard | null> => {
    try {
      const updated = await apiUpdatePipelineCard(id, data as Record<string, unknown>);
      setCards(prev => prev.map(c => (c.id === id ? updated : c)));
      return updated;
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao atualizar card');
      return null;
    }
  }, []);

  const moveCard = useCallback(async (cardId: string, newColumnId: string, newPosition: number) => {
    setCards(prev => {
      const card = prev.find(c => c.id === cardId);
      if (!card) return prev;
      const rest = prev.filter(c => c.id !== cardId);
      const updated = { ...card, columnId: newColumnId, position: newPosition };
      return [...rest, updated];
    });
    try {
      const colName = columns.find(c => c.id === newColumnId)?.name ?? '';
      await apiUpdatePipelineCard(cardId, {
        columnId: newColumnId,
        position: newPosition,
        ...(colName ? { currentStatus: colName } : {}),
      });
      if (colName) {
        setCards(prev => prev.map(c =>
          c.id === cardId ? { ...c, currentStatus: colName } : c
        ));
      }
    } catch {
      toast.error('Erro ao mover card');
      refresh();
    }
  }, [refresh, columns]);

  const deleteCard = useCallback(async (id: string) => {
    if (!confirm('Excluir este cliente do pipeline?')) return;
    try {
      await apiDeletePipelineCard(id);
      setCards(prev => prev.filter(c => c.id !== id));
      toast.success('Card excluído');
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao excluir card');
    }
  }, []);

  const createColumn = useCallback(async (data: { name: string; color?: string; blockKey: string }): Promise<PipelineColumn | null> => {
    try {
      const col = await apiCreatePipelineColumn(data);
      setColumns(prev => [...prev, col]);
      toast.success(`Coluna "${col.name}" criada`);
      return col;
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao criar coluna');
      return null;
    }
  }, []);

  const updateColumn = useCallback(async (id: string, data: Partial<PipelineColumn>) => {
    try {
      const updated = await apiUpdatePipelineColumn(id, data as Record<string, unknown>);
      setColumns(prev => prev.map(c => (c.id === id ? updated : c)));
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao atualizar coluna');
    }
  }, []);

  const reorderColumns = useCallback(async (orderedIds: string[]) => {
    // Optimistic update
    setColumns(prev => {
      const map = new Map(prev.map(c => [c.id, c]));
      return orderedIds.map((id, idx) => ({ ...map.get(id)!, position: idx }));
    });
    // Persist each column's new position
    try {
      await Promise.all(orderedIds.map((id, idx) => apiUpdatePipelineColumn(id, { position: idx })));
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao reordenar colunas');
    }
  }, []);

  const deleteColumn = useCallback(async (id: string): Promise<boolean> => {
    try {
      await apiDeletePipelineColumn(id);
      setColumns(prev => prev.filter(c => c.id !== id));
      toast.success('Coluna excluída');
      return true;
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao excluir coluna');
      return false;
    }
  }, []);

  return (
    <PipelineContext.Provider value={{
      columns, cards, loading, refresh,
      createCard, updateCard, moveCard, deleteCard,
      createColumn, updateColumn, deleteColumn, reorderColumns,
      setCards, setColumns,
    }}>
      {children}
    </PipelineContext.Provider>
  );
}

export function usePipeline() {
  const ctx = useContext(PipelineContext);
  if (!ctx) throw new Error('usePipeline must be used within PipelineProvider');
  return ctx;
}

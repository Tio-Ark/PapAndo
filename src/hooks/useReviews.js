// src/hooks/useReviews.js
// Hook que gerencia o carregamento de avaliacoes reais de um estabelecimento.

import { useEffect, useState } from 'react';
import { listReviewsByEstablishment } from '../lib/data.js';

export function useReviews({ selected, isSupabaseConfigured }) {
  const [reviewsByEstablishment, setReviewsByEstablishment] = useState({});

  useEffect(() => {
    if (!selected || !isSupabaseConfigured) return;
    if (typeof selected.id === 'number') return;
    if (reviewsByEstablishment[selected.id]) return;
    (async () => {
      const { data, error } = await listReviewsByEstablishment(selected.id);
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao buscar avaliacoes:', error);
        setReviewsByEstablishment((prev) => ({ ...prev, [selected.id]: [] }));
        return;
      }
      setReviewsByEstablishment((prev) => ({ ...prev, [selected.id]: data || [] }));
    })();
  }, [selected, isSupabaseConfigured, reviewsByEstablishment]);

  function refreshReviews(establishmentId) {
    if (!establishmentId || typeof establishmentId === 'number') return;
    setReviewsByEstablishment((prev) => {
      const next = { ...prev };
      delete next[establishmentId];
      return next;
    });
  }

  return { reviewsByEstablishment, refreshReviews };
}

export default useReviews;

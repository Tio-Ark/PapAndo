// src/hooks/useMyEstablishments.js
// Hook que gerencia o carregamento dos estabelecimentos onde o usuario
// autenticado e dono, via tabela establishment_owners.

import { useEffect, useState, useCallback } from 'react';
import { listMyOwnedEstablishments } from '../lib/data.js';

export function useMyEstablishments(isSupabaseConfigured, user) {
  const [myEstablishments, setMyEstablishments] = useState([]);
  const [myEstLoaded, setMyEstLoaded] = useState(false);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setMyEstablishments([]);
      setMyEstLoaded(true);
      return;
    }
    setMyEstLoaded(false);
    try {
      const { data, error } = await listMyOwnedEstablishments();
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao buscar meus estabelecimentos:', error);
        setMyEstLoaded(true);
        return;
      }
      setMyEstablishments(data || []);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Pap&ando] Erro inesperado ao buscar estabelecimentos:', err);
    } finally {
      setMyEstLoaded(true);
    }
  }, [isSupabaseConfigured, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { myEstablishments, myEstLoaded, refresh };
}

export default useMyEstablishments;

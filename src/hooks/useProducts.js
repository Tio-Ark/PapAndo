// src/hooks/useProducts.js
// Hook que gerencia o carregamento de produtos de estabelecimentos,
// tanto do estabelecimento selecionado quanto dos meus estabelecimentos.

import { useEffect, useState } from 'react';
import { listProductsByEstablishment } from '../lib/data.js';

export function useProducts({ selected, isSupabaseConfigured, myEstablishments }) {
  const [productsByEstablishment, setProductsByEstablishment] = useState({});

  // Carrega produtos do estabelecimento selecionado quando ele e real (UUID)
  useEffect(() => {
    if (!selected || !isSupabaseConfigured) return;
    // IDs do demo sao numericos (1, 2, 3). Pula esses.
    if (typeof selected.id === 'number') return;
    if (productsByEstablishment[selected.id]) return;
    (async () => {
      const { data, error } = await listProductsByEstablishment(selected.id);
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao buscar produtos:', error);
        setProductsByEstablishment((prev) => ({ ...prev, [selected.id]: [] }));
        return;
      }
      setProductsByEstablishment((prev) => ({ ...prev, [selected.id]: data || [] }));
    })();
  }, [selected, isSupabaseConfigured, productsByEstablishment]);

  // Carrega produtos de cada estabelecimento onde o usuario e dono
  useEffect(() => {
    if (!isSupabaseConfigured || !myEstablishments.length) return;
    myEstablishments.forEach((est) => {
      if (productsByEstablishment[est.id]) return;
      (async () => {
        const { data, error } = await listProductsByEstablishment(est.id);
        if (error) {
          // eslint-disable-next-line no-console
          console.error('[Pap&ando] Falha ao buscar produtos:', error);
          return;
        }
        setProductsByEstablishment((prev) => ({ ...prev, [est.id]: data || [] }));
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myEstablishments, isSupabaseConfigured]);

  // Helper: refresh dos produtos de um estabelecimento no map (chamado apos CRUD)
  function refreshProducts(establishmentId) {
    if (!establishmentId || typeof establishmentId === 'number') return;
    setProductsByEstablishment((prev) => {
      const next = { ...prev };
      delete next[establishmentId];
      return next;
    });
  }

  return { productsByEstablishment, refreshProducts };
}

export default useProducts;

// src/hooks/useEstablishments.js
// Hook que gerencia o carregamento de estabelecimentos reais do Supabase,
// distinguindo explicitamente: carregando / dados reais / vazio legítimo / erro.
// Quando o Supabase nao esta configurado, retorna modo demonstrativo.

import { useEffect, useState } from 'react';
import { listApprovedEstablishments } from '../lib/data.js';

export function useEstablishments(isSupabaseConfigured) {
  const [realPlaces, setRealPlaces] = useState([]);
  const [estSource, setEstSource] = useState('demo');
  const [placesError, setPlacesError] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setEstSource('demo');
      setPlacesError(null);
      setRealPlaces([]);
      return;
    }
    setPlacesError(null);
    (async () => {
      const { source, data, error } = await listApprovedEstablishments();
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao buscar estabelecimentos:', error);
        setPlacesError(error.message || 'Falha ao conectar ao Supabase.');
        setEstSource('supabase');
        return;
      }
      setEstSource(source);
      if (data && data.length) {
        setRealPlaces(
          data.map((row) => ({
            id: row.id,
            name: row.name,
            category: row.category,
            city: row.city + (row.state ? ', ' + row.state : ''),
            rating: 0,
            reviews: 0,
            price: 'R$ —',
            distance: '—',
            image: row.cover_url || '',
            desc: row.description || 'Sem descricao cadastrada.',
            verified: row.status === 'approved',
            address: row.address,
            phone: row.phone,
            opening_hours: row.opening_hours || {},
            status: row.status,
            cover_url: row.cover_url,
            logo_url: row.logo_url,
            cnpj: row.cnpj,
            legal_name: row.legal_name,
            raw: row,
          }))
        );
      } else {
        // Consulta bem-sucedida, mas sem estabelecimentos aprovados: vazio legítimo.
        setRealPlaces([]);
      }
    })();
  }, [isSupabaseConfigured]);

  return { realPlaces, estSource, placesError, setRealPlaces, setPlacesError, setEstSource };
}

export default useEstablishments;

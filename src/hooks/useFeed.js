// src/hooks/useFeed.js
// Hook que gerencia o carregamento de publicacoes reais do feed.

import { useEffect, useState } from 'react';
import { listFeedPosts } from '../lib/data.js';

export function useFeed(isSupabaseConfigured) {
  const [feedPosts, setFeedPosts] = useState([]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setFeedPosts([]);
      return;
    }
    (async () => {
      const { data, error } = await listFeedPosts({ limit: 30 });
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao buscar o feed:', error);
        setFeedPosts([]);
        return;
      }
      setFeedPosts(Array.isArray(data) ? data : []);
    })();
  }, [isSupabaseConfigured]);

  function refreshFeed() {
    if (!isSupabaseConfigured) return;
    (async () => {
      const { data, error } = await listFeedPosts({ limit: 30 });
      if (error) {
        // eslint-disable-next-line no-console
        console.error('[Pap&ando] Falha ao recarregar o feed:', error);
        return;
      }
      setFeedPosts(Array.isArray(data) ? data : []);
    })();
  }

  return { feedPosts, refreshFeed };
}

export default useFeed;

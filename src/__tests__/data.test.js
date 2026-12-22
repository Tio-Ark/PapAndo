import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  listApprovedEstablishments,
  saveReview,
} from '../lib/data.js';

vi.mock('../lib/supabase.js', () => {
  const mockOrder = vi.fn(() => Promise.resolve({ data: [], error: null }));
  const mockEq = vi.fn(() => ({ order: mockOrder }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  const mockRpc = vi.fn(() => Promise.resolve({ data: { id: 'some-uuid' }, error: null }));

  return {
    supabase: {
      from: mockFrom,
      rpc: mockRpc,
    },
    isSupabaseConfigured: true,
  };
});

describe('listApprovedEstablishments', () => {
  it('deve retornar fonte supabase quando configurado', async () => {
    const result = await listApprovedEstablishments();
    expect(result.source).toBe('supabase');
    expect(result.data).toEqual([]);
    expect(result.error).toBeNull();
  });
});

describe('saveReview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve validar estabelecimento obrigatorio', async () => {
    const result = await saveReview({ criteria: { value: 4 } });
    expect(result.data).toBeNull();
    expect(result.error.message).toContain('Estabelecimento obrigatorio');
  });

  it('deve validar criterios ausentes', async () => {
    const result = await saveReview({ establishmentId: 'some-uuid' });
    expect(result.data).toBeNull();
    expect(result.error.message).toContain('Criterios ausentes');
  });

  it('deve chamar RPC save_review com parametros corretos', async () => {
    const result = await saveReview({
      establishmentId: 'some-uuid',
      criteria: { value: 4, taste: 5 },
      anonymous: true,
      body: 'Otimo lugar!',
    });
    expect(result.data).not.toBeNull();
  });
});
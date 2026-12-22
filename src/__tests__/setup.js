import { vi } from 'vitest';

// Mock do Supabase para testes de unidade (nao depende do banco real)
vi.mock('../lib/supabase.js', () => ({
  supabase: null,
  isSupabaseConfigured: false,
}));
import { describe, it, expect } from 'vitest';
import App from '../App.jsx';

describe('App', () => {
  it('deve ser um componente valido', () => {
    expect(typeof App).toBe('function');
  });
});
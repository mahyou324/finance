import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/error-handler', () => ({
  handleError: vi.fn(),
}));

vi.mock('@/components/ui/button', () => {
  const React = require('react');
  return {
    Button: ({ children, onClick, ...props }: any) =>
      React.createElement('button', { onClick, ...props }, children),
  };
});

const Bomb = () => { throw new Error('BOOM!'); };

// eslint-disable-next-line @typescript-eslint/no-unused-expressions
ErrorEvent; // force import pour éviter l'erreur référence

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders children when no error', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    render(<ErrorBoundary><p>OK</p></ErrorBoundary>);
    expect(screen.getByText('OK')).toBeDefined();
  });

  it('catches error and shows fallback UI', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText('Une erreur inattendue s\'est produite')).toBeDefined();
    spy.mockRestore();
  });

  it('shows context-specific message when context prop is set', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary context="Paie">
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText(/module "Paie"/)).toBeDefined();
    spy.mockRestore();
  });

  it('renders custom fallback when provided', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary fallback={<div>Custom Error UI</div>}>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText('Custom Error UI')).toBeDefined();
    expect(() => screen.getByText('Une erreur inattendue')).toThrow();
    spy.mockRestore();
  });

  it('resets and re-catches error when "Réessayer" is clicked', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByText('Une erreur inattendue s\'est produite')).toBeDefined();
    fireEvent.click(screen.getByText('Réessayer'));
    expect(screen.getByText('Une erreur inattendue s\'est produite')).toBeDefined();
    spy.mockRestore();
  });

  it('shows error details after toggling', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(document.querySelector('.font-mono')).toBeNull();
    fireEvent.click(screen.getByText('Détails de l\'erreur'));
    expect(document.querySelector('.font-mono')?.textContent).toContain('BOOM!');
    spy.mockRestore();
  });

  it('calls handleError on catch', async () => {
    const { ErrorBoundary } = await import('../error-boundary');
    const { handleError } = await import('@/lib/error-handler');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary context="Test">
        <Bomb />
      </ErrorBoundary>
    );
    expect(handleError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'BOOM!' }),
      expect.objectContaining({ context: 'Test', silent: true }),
    );
    spy.mockRestore();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockCan = vi.fn();

vi.mock('@/lib/use-permission', () => ({
  usePermission: () => ({ can: mockCan }),
}));

vi.mock('@/components/providers/auth-provider', () => ({
  useAuth: () => ({ user: { role: 'admin' } }),
}));

describe('PermissionGuard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders children when permission is granted', async () => {
    mockCan.mockReturnValue(true);
    const { PermissionGuard } = await import('../ui/permission-guard');
    render(<PermissionGuard permission="view_dashboard"><p>Dashboard</p></PermissionGuard>);
    expect(screen.getByText('Dashboard')).toBeDefined();
  });

  it('shows restricted message when permission is denied', async () => {
    mockCan.mockReturnValue(false);
    const { PermissionGuard } = await import('../ui/permission-guard');
    render(<PermissionGuard permission="view_dashboard"><p>Dashboard</p></PermissionGuard>);
    expect(screen.getByText('Accès restreint')).toBeDefined();
    expect(() => screen.getByText('Dashboard')).toThrow();
  });

  it('shows custom fallback when permission denied and fallback provided', async () => {
    mockCan.mockReturnValue(false);
    const { PermissionGuard } = await import('../ui/permission-guard');
    render(
      <PermissionGuard permission="view_dashboard" fallback={<div>Bloqué</div>}>
        <p>Dashboard</p>
      </PermissionGuard>
    );
    expect(screen.getByText('Bloqué')).toBeDefined();
  });
});

describe('EditGuard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders children when edit permission is granted', async () => {
    mockCan.mockReturnValue(true);
    const { EditGuard } = await import('../ui/permission-guard');
    render(<EditGuard editPermission="edit_invoicing"><button>Modifier</button></EditGuard>);
    expect(screen.getByText('Modifier')).toBeDefined();
  });

  it('hides children when edit permission is denied', async () => {
    mockCan.mockReturnValue(false);
    const { EditGuard } = await import('../ui/permission-guard');
    const { container } = render(<EditGuard editPermission="edit_invoicing"><button>Modifier</button></EditGuard>);
    expect(container.innerHTML).toBe('');
  });

  it('shows fallback when edit denied and fallback provided', async () => {
    mockCan.mockReturnValue(false);
    const { EditGuard } = await import('../ui/permission-guard');
    render(
      <EditGuard editPermission="edit_invoicing" fallback={<span>Lecture seule</span>}>
        <button>Modifier</button>
      </EditGuard>
    );
    expect(screen.getByText('Lecture seule')).toBeDefined();
  });
});

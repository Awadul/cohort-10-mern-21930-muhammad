import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../context/AuthContext';
import client, { TOKEN_REFRESHED_EVENT, SESSION_EXPIRED_EVENT } from '../api/client';

jest.mock('../api/client', () => {
  const actual = jest.requireActual('../api/client');
  return {
    __esModule: true,
    ...actual,
    default: {
      get: jest.fn(),
      post: jest.fn(),
    },
  };
});

jest.mock('../utils/guestSync', () => ({
  syncGuestNotesIfAny: jest.fn().mockResolvedValue({ syncedCount: 0, hasError: false }),
}));

function AuthHarness() {
  const { user, token, isAuthenticated, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? 'yes' : 'no'}</span>
      <span data-testid="auth-token">{token || ''}</span>
      <span data-testid="auth-email">{user?.email || ''}</span>
      <button type="button" onClick={logout}>
        Log out
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  const mockedClient = client as unknown as {
    get: jest.Mock;
    post: jest.Mock;
  };

  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    mockedClient.post.mockResolvedValue({ data: { success: true, data: { loggedOut: true } } });
  });

  it('calls POST /auth/logout with active token and clears localStorage on logout', async () => {
    localStorage.setItem('notes_auth_token', 'active-jwt-token');
    localStorage.setItem(
      'notes_user_data',
      JSON.stringify({ id: 'u1', name: 'Ava', email: 'ava@example.com' })
    );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('yes');
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    await waitFor(() => {
      expect(mockedClient.post).toHaveBeenCalledWith(
        '/auth/logout',
        {},
        { headers: { Authorization: 'Bearer active-jwt-token' } }
      );
    });

    expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    expect(localStorage.getItem('notes_auth_token')).toBeNull();
    expect(localStorage.getItem('notes_user_data')).toBeNull();
  });

  it('updates token and clears session on token-refreshed and session-expired events', () => {
    localStorage.setItem('notes_auth_token', 'old-jwt');
    localStorage.setItem(
      'notes_user_data',
      JSON.stringify({ id: 'u1', name: 'Ava', email: 'ava@example.com' })
    );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent(TOKEN_REFRESHED_EVENT, {
          detail: {
            token: 'fresh-jwt',
            user: { id: 'u1', name: 'Ava', email: 'ava@example.com' },
          },
        })
      );
    });

    expect(screen.getByTestId('auth-token')).toHaveTextContent('fresh-jwt');

    act(() => {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    });

    expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('');
  });
});

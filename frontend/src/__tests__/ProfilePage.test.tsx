import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProfilePage from '../pages/ProfilePage';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../hooks/useNotes';
import { SINGLE_KEY_SHORTCUTS_KEY } from '../utils/shortcutPreferences';

jest.mock('../context/AuthContext');
jest.mock('../hooks/useNotes');
jest.mock('../api/client', () => ({
  __esModule: true,
  default: {
    patch: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockedClient = client as unknown as {
  patch: jest.Mock;
  put: jest.Mock;
  delete: jest.Mock;
};

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockedUseNotes = useNotes as jest.MockedFunction<typeof useNotes>;

describe('ProfilePage', () => {
  it('excludes archived notes and archive tag from active profile stats', () => {
    mockedUseAuth.mockReturnValue({
      user: { id: 'user-abc-123', name: 'Awais', email: 'awais@example.com' },
      token: 'token',
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      refreshUser: jest.fn(),
    });

    mockedUseNotes.mockReturnValue({
      notes: [
        {
          id: 'n1',
          userId: 'user-abc-123',
          title: 'Active Note',
          content: '',
          color: 'slate',
          isPinned: true,
          tags: ['work'],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'n2',
          userId: 'user-abc-123',
          title: 'Archived Note',
          content: '',
          color: 'slate',
          isPinned: true,
          tags: ['archive'],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
      searchQuery: '',
      setSearchQuery: jest.fn(),
      selectedTag: '',
      setSelectedTag: jest.fn(),
      errorMessage: '',
      allTags: ['work', 'archive'],
      addCustomFolder: jest.fn(),
      fetchNotes: jest.fn(),
      createNote: jest.fn(),
      updateNote: jest.fn(),
      deleteNote: jest.fn(),
      togglePin: jest.fn(),
      exportNotes: jest.fn(),
      importNotes: jest.fn(),
      removeNoteLocally: jest.fn(),
      restoreNoteLocally: jest.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'My Profile' })).toBeInTheDocument();
    expect(screen.getAllByText('Folders').length).toBeGreaterThanOrEqual(2);
    const statValues = screen
      .getAllByText('1')
      .filter((el) => el.classList.contains('statValue'));
    expect(statValues).toHaveLength(3);
    expect(screen.getByText('user-abc-123')).toBeInTheDocument();

    const toggle = screen.getByRole('switch', { name: 'Single key shortcuts' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(localStorage.getItem(SINGLE_KEY_SHORTCUTS_KEY)).toBe('false');
  });

  it('submits profile updates, password changes, and account deletion', async () => {
    const logoutMock = jest.fn();
    const refreshUserMock = jest.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      user: { id: 'user-abc-123', name: 'Awais', email: 'awais@example.com' },
      token: 'token',
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: logoutMock,
      refreshUser: refreshUserMock,
    });

    mockedUseNotes.mockReturnValue({
      notes: [],
      isLoading: false,
      searchQuery: '',
      setSearchQuery: jest.fn(),
      selectedTag: '',
      setSelectedTag: jest.fn(),
      errorMessage: '',
      pendingOfflineCount: 0,
      isOffline: false,
      allTags: [],
      addCustomFolder: jest.fn(),
      fetchNotes: jest.fn(),
      createNote: jest.fn(),
      updateNote: jest.fn(),
      deleteNote: jest.fn(),
      togglePin: jest.fn(),
      exportNotes: jest.fn(),
      importNotes: jest.fn(),
      removeNoteLocally: jest.fn(),
      restoreNoteLocally: jest.fn(),
    });

    mockedClient.patch.mockResolvedValue({
      data: { success: true, data: { id: 'user-abc-123', name: 'Awais Updated', email: 'new@example.com' } },
    });
    mockedClient.put.mockResolvedValue({ data: { success: true, data: { passwordChanged: true } } });
    mockedClient.delete.mockResolvedValue({ data: { success: true, data: { id: 'user-abc-123' } } });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ProfilePage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Awais Updated' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }));

    await waitFor(() => {
      expect(mockedClient.patch).toHaveBeenCalledWith('/users/me', {
        name: 'Awais Updated',
        email: 'new@example.com',
      });
    });

    fireEvent.change(screen.getByLabelText('Current Password'), { target: { value: 'OldPass123' } });
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: 'NewPass1234' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), { target: { value: 'NewPass1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(mockedClient.put).toHaveBeenCalledWith('/users/me/password', {
        currentPassword: 'OldPass123',
        newPassword: 'NewPass1234',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    fireEvent.change(screen.getByPlaceholderText('Current password'), { target: { value: 'NewPass1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(mockedClient.delete).toHaveBeenCalledWith('/users/me', {
        data: { password: 'NewPass1234' },
      });
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
  });
});

import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProfilePage from '../pages/ProfilePage';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../hooks/useNotes';
import { SINGLE_KEY_SHORTCUTS_KEY } from '../utils/shortcutPreferences';

jest.mock('../context/AuthContext');
jest.mock('../hooks/useNotes');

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
});

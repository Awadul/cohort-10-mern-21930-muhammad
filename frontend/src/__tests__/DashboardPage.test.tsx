import { useState } from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../pages/DashboardPage';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../hooks/useNotes';

jest.mock('../context/AuthContext');
jest.mock('../hooks/useNotes');
jest.mock('../components/NoteEditor', () => () => null);

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockedUseNotes = useNotes as jest.MockedFunction<typeof useNotes>;

describe('DashboardPage folder and All Notes state sync', () => {
  beforeEach(() => {
    localStorage.clear();
    mockedUseAuth.mockReturnValue({
      user: { id: 'u1', name: 'Tester', email: 'tester@example.com' },
      token: 'token',
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      refreshUser: jest.fn(),
    });

    mockedUseNotes.mockImplementation((opts = {}) => {
      const [selectedTag, setSelectedTag] = useState(opts.initialTag || '');
      const allNotes = [
        {
          id: 'n1',
          userId: 'u1',
          title: 'Yea Note',
          content: '',
          color: 'sage' as const,
          isPinned: false,
          tags: ['yea'],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'n2',
          userId: 'u1',
          title: 'General Note',
          content: '',
          color: 'slate' as const,
          isPinned: false,
          tags: ['work'],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ];
      return {
        notes: selectedTag ? allNotes.filter((n) => n.tags.includes(selectedTag)) : allNotes,
        isLoading: false,
        searchQuery: '',
        setSearchQuery: jest.fn(),
        selectedTag,
        setSelectedTag,
        errorMessage: '',
        allTags: ['work', 'yea'],
        addCustomFolder: jest.fn((t) => t),
        fetchNotes: jest.fn(),
        createNote: jest.fn(),
        updateNote: jest.fn(),
        deleteNote: jest.fn(),
        togglePin: jest.fn(),
        exportNotes: jest.fn(),
        importNotes: jest.fn(),
        removeNoteLocally: jest.fn(),
        restoreNoteLocally: jest.fn(),
      };
    });
  });

  it('clears folder filter on single click of All Notes and toggles subfolder deterministically', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard?tag=yea']}>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: '#yea' })).toBeInTheDocument();
    expect(screen.getByText('Yea Note')).toBeInTheDocument();
    expect(screen.queryByText('General Note')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /all notes/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'All Notes' })).toBeInTheDocument();
    expect(screen.getByText('General Note')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /folders/i }));
    const yeaFolderBtn = screen.getByRole('button', { name: '#yea' });
    fireEvent.click(yeaFolderBtn);
    expect(screen.queryByText('General Note')).not.toBeInTheDocument();

    fireEvent.click(yeaFolderBtn);
    expect(screen.getByText('General Note')).toBeInTheDocument();

    fireEvent.click(yeaFolderBtn);
    expect(screen.queryByText('General Note')).not.toBeInTheDocument();
  });

  it('excludes archive tag from sidebar folders and active dashboard list', () => {
    mockedUseNotes.mockReturnValue({
      notes: [
        {
          id: 'active-1',
          userId: 'u1',
          title: 'Active Roadmap',
          content: '',
          color: 'slate',
          isPinned: false,
          tags: ['work'],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'archived-1',
          userId: 'u1',
          title: 'Old Archived Note',
          content: '',
          color: 'slate',
          isPinned: false,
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
      allTags: ['archive', 'work'],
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
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Active Roadmap')).toBeInTheDocument();
    expect(screen.queryByText('Old Archived Note')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '#archive' })).not.toBeInTheDocument();
  });

  it('targets the visually focused pinned card first when using J and D keyboard navigation', () => {
    const deleteNoteMock = jest.fn().mockResolvedValue(undefined);
    const removeLocallyMock = jest.fn();
    mockedUseNotes.mockReturnValue({
      notes: [
        {
          id: 'unpinned-first',
          userId: 'u1',
          title: 'Unpinned First In Array',
          content: '',
          color: 'slate',
          isPinned: false,
          tags: [],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'pinned-second',
          userId: 'u1',
          title: 'Pinned Rendered First',
          content: '',
          color: 'sand',
          isPinned: true,
          tags: [],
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
      allTags: [],
      addCustomFolder: jest.fn(),
      fetchNotes: jest.fn(),
      createNote: jest.fn(),
      updateNote: jest.fn(),
      deleteNote: deleteNoteMock,
      togglePin: jest.fn(),
      exportNotes: jest.fn(),
      importNotes: jest.fn(),
      removeNoteLocally: removeLocallyMock,
      restoreNoteLocally: jest.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>
    );

    fireEvent.keyDown(window, { key: 'j' });
    fireEvent.keyDown(window, { key: 'd' });

    expect(removeLocallyMock).toHaveBeenCalledWith('pinned-second');
  });

  it('shows focused inline first-run input on zero notes, saves unstaged on Enter, and ignores Q while palette is open', async () => {
    const createNoteMock = jest.fn().mockResolvedValue({
      id: 'first-1',
      userId: 'u1',
      title: 'Call dentist',
      content: '',
      color: 'slate',
      isPinned: false,
      tags: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    mockedUseNotes.mockReturnValue({
      notes: [],
      isLoading: false,
      searchQuery: '',
      setSearchQuery: jest.fn(),
      selectedTag: '',
      setSelectedTag: jest.fn(),
      errorMessage: '',
      allTags: [],
      addCustomFolder: jest.fn(),
      fetchNotes: jest.fn(),
      createNote: createNoteMock,
      updateNote: jest.fn(),
      deleteNote: jest.fn(),
      togglePin: jest.fn(),
      exportNotes: jest.fn(),
      importNotes: jest.fn(),
      removeNoteLocally: jest.fn(),
      restoreNoteLocally: jest.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>
    );

    const firstInput = screen.getByLabelText('First note input') as HTMLInputElement;
    expect(document.activeElement).toBe(firstInput);
    expect(screen.queryByText('Daily Brain Dump')).not.toBeInTheDocument();

    fireEvent.change(firstInput, { target: { value: 'Call dentist' } });
    fireEvent.keyDown(firstInput, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(createNoteMock).toHaveBeenCalledWith({
        title: 'Call dentist',
        content: '',
        tags: [],
        color: 'slate',
        isPinned: false,
      });
    });

    firstInput.blur();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const paletteInput = screen.getByLabelText('Command or search notes');
    expect(document.activeElement).toBe(paletteInput);

    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();
  });

  it('provides UndoToast when archiving a note from card menu', async () => {
    const updateNoteMock = jest.fn().mockResolvedValue({
      id: 'n-arch',
      userId: 'u1',
      title: 'Quarter Plan',
      content: '',
      color: 'slate',
      isPinned: false,
      tags: ['work', 'archive'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    mockedUseNotes.mockReturnValue({
      notes: [
        {
          id: 'n-arch',
          userId: 'u1',
          title: 'Quarter Plan',
          content: '',
          color: 'slate',
          isPinned: false,
          tags: ['work'],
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
      allTags: ['work'],
      addCustomFolder: jest.fn(),
      fetchNotes: jest.fn(),
      createNote: jest.fn(),
      updateNote: updateNoteMock,
      deleteNote: jest.fn(),
      togglePin: jest.fn(),
      exportNotes: jest.fn(),
      importNotes: jest.fn(),
      removeNoteLocally: jest.fn(),
      restoreNoteLocally: jest.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardPage />
      </MemoryRouter>
    );

    const cardEl = screen.getByText('Quarter Plan').closest('article') as HTMLElement;
    fireEvent.click(within(cardEl).getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archive note' }));

    await waitFor(() => {
      expect(updateNoteMock).toHaveBeenCalledWith('n-arch', { tags: ['work', 'archive'] });
    });

    const undoBtn = await screen.findByRole('button', { name: /undo/i });
    fireEvent.click(undoBtn);
    await waitFor(() => {
      expect(updateNoteMock).toHaveBeenLastCalledWith('n-arch', { tags: ['work'] });
    });
  });
});

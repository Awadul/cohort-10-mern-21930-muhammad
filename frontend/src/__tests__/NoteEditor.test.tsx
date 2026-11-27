import { StrictMode } from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import NoteEditor from '../components/NoteEditor';
import { useEditor } from '@tiptap/react';

jest.mock('@tiptap/react', () => ({
  useEditor: jest.fn(),
  EditorContent: () => <div data-testid="editor-content" />,
}));

jest.mock('@tiptap/starter-kit', () => ({
  __esModule: true,
  default: {},
}));

const mockedUseEditor = useEditor as jest.Mock;

describe('NoteEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not initialize TipTap when closed', () => {
    const { container } = render(
      <NoteEditor note={null} isOpen={false} onClose={jest.fn()} onSave={jest.fn()} />
    );

    expect(container.firstChild).toBeNull();
    expect(mockedUseEditor).not.toHaveBeenCalled();
  });

  it('does not throw when editor is destroyed in StrictMode and focuses new note title synchronously', async () => {
    const setContentMock = jest.fn(() => {
      throw new TypeError("Cannot read properties of null (reading 'commands')");
    });

    mockedUseEditor.mockReturnValue({
      isDestroyed: true,
      getHTML: () => '<p></p>',
      isActive: () => false,
      commands: { setContent: setContentMock },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    expect(() =>
      render(
        <StrictMode>
          <NoteEditor note={null} isOpen={true} onClose={jest.fn()} onSave={jest.fn()} />
        </StrictMode>
      )
    ).not.toThrow();

    const titleInput = screen.getByPlaceholderText('Note title...');
    expect(titleInput).toBeInTheDocument();
    expect(document.activeElement).toBe(titleInput);

    await screen.findByTestId('editor-content');
    expect(setContentMock).not.toHaveBeenCalled();
  });

  it('displays save error banner and stays open when manual save fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSaveFail = jest.fn().mockRejectedValue(new Error('Network down'));
    const onClose = jest.fn();

    mockedUseEditor.mockReturnValue({
      isDestroyed: false,
      getHTML: () => '<p>Body</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    render(<NoteEditor note={null} isOpen={true} onClose={onClose} onSave={onSaveFail} />);
    await screen.findByTestId('editor-content');
    fireEvent.click(screen.getByRole('button', { name: 'Save Note' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Failed to save note. Check your connection and try again.'
      );
    });
    expect(onClose).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('asks confirmation before discarding an unsaved non-empty new draft and preserves autosave stability', async () => {
    const onClose = jest.fn();
    mockedUseEditor.mockReturnValue({
      isDestroyed: false,
      getHTML: () => '<p>Important thought</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    const { rerender } = render(
      <NoteEditor note={null} isOpen={true} onClose={onClose} onSave={jest.fn()} />
    );
    await screen.findByTestId('editor-content');

    const titleInput = screen.getByPlaceholderText('Note title...');
    fireEvent.change(titleInput, { target: { value: 'Draft Plan' } });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard unsaved draft?')).toBeInTheDocument();

    rerender(<NoteEditor note={null} isOpen={true} onClose={onClose} onSave={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('triggers debounced autosave on body onUpdate without looping when parent re-renders new onSave', async () => {
    let capturedOnUpdate: (() => void) | undefined;
    const stableEditor = {
      isDestroyed: false,
      getHTML: () => '<p>Updated body</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    };
    mockedUseEditor.mockImplementation((opts: { onUpdate?: () => void }) => {
      capturedOnUpdate = opts.onUpdate;
      return stableEditor;
    });

    const firstSave = jest.fn().mockResolvedValue(undefined);
    const secondSave = jest.fn().mockResolvedValue(undefined);
    const existingNote = {
      id: 'n1',
      userId: 'u1',
      title: 'Existing Note',
      content: '<p>Initial</p>',
      color: 'slate' as const,
      isPinned: false,
      tags: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const { rerender } = render(
      <NoteEditor note={existingNote} isOpen={true} onClose={jest.fn()} onSave={firstSave} />
    );
    await screen.findByTestId('editor-content');

    jest.useFakeTimers();
    act(() => {
      capturedOnUpdate?.();
    });
    await act(async () => {
      jest.advanceTimersByTime(1600);
      await Promise.resolve();
    });
    expect(firstSave).toHaveBeenCalledTimes(1);

    rerender(
      <NoteEditor note={existingNote} isOpen={true} onClose={jest.fn()} onSave={secondSave} />
    );
    await act(async () => {
      jest.advanceTimersByTime(3200);
      await Promise.resolve();
    });
    expect(secondSave).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('does not show draft stamp or fire autosave immediately after opening an existing note', async () => {
    const existingSave = jest.fn().mockResolvedValue(undefined);
    mockedUseEditor.mockReturnValue({
      isDestroyed: false,
      getHTML: () => '<p>Saved body</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    const existingNote = {
      id: 'n-existing',
      userId: 'u1',
      title: 'Saved Title',
      content: '<p>Saved body</p>',
      color: 'teal' as const,
      status: 'in_progress' as const,
      isPinned: true,
      tags: ['work'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    render(
      <NoteEditor note={existingNote} isOpen={true} onClose={jest.fn()} onSave={existingSave} />
    );
    await screen.findByTestId('editor-content');

    jest.useFakeTimers();
    expect(screen.queryByText('[ DRAFT ]')).not.toBeInTheDocument();
    await act(async () => {
      jest.advanceTimersByTime(2000);
      await Promise.resolve();
    });
    expect(existingSave).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('pins, changes stage, and adds folder without opening any Details panel, with keyboard-accessible More menu', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    mockedUseEditor.mockReturnValue({
      isDestroyed: false,
      getHTML: () => '<p>Body</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    render(
      <NoteEditor
        note={null}
        isOpen={true}
        availableFolders={['work', 'personal']}
        onClose={jest.fn()}
        onSave={onSave}
      />
    );
    await screen.findByTestId('editor-content');

    expect(screen.queryByText('Details & Tags')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Note title...'), { target: { value: 'Board Plan' } });
    fireEvent.change(screen.getByLabelText('Board stage'), { target: { value: 'in_progress' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pin note' }));

    fireEvent.click(screen.getByRole('button', { name: /Add folder/i }));
    const folderInput = screen.getByLabelText('Folder name');
    expect(document.activeElement).toBe(folderInput);
    fireEvent.click(screen.getByRole('option', { name: '#work' }));
    expect(screen.getByText('#work')).toBeInTheDocument();

    const moreBtn = screen.getByRole('button', { name: 'More editor actions' });
    fireEvent.click(moreBtn);
    const moreMenu = screen.getByRole('menu', { name: 'More editor actions' });
    fireEvent.keyDown(moreMenu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(moreBtn);

    fireEvent.click(moreBtn);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Color Teal' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save Note' }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Board Plan',
          status: 'in_progress',
          isPinned: true,
          color: 'teal',
          tags: ['work'],
        })
      );
    });
  });

  it('shows visible failed autosave state, keeps user text, retries, and flushes on close', async () => {
    mockedUseEditor.mockReturnValue({
      isDestroyed: false,
      getHTML: () => '<p>Body</p>',
      isActive: () => false,
      commands: { setContent: jest.fn() },
      chain: () => ({ focus: () => ({ run: jest.fn() }) }),
    });

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSave = jest
      .fn()
      .mockRejectedValueOnce(new Error('Transient failure'))
      .mockResolvedValue(undefined);
    const onClose = jest.fn();

    const existingNote = {
      id: 'n-resilient',
      userId: 'u1',
      title: 'Original',
      content: '<p>Body</p>',
      color: 'slate' as const,
      isPinned: false,
      tags: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    render(<NoteEditor note={existingNote} isOpen={true} onClose={onClose} onSave={onSave} />);
    await screen.findByTestId('editor-content');

    jest.useFakeTimers();
    const titleInput = screen.getByPlaceholderText('Note title...') as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: 'Unsaved Important Edit' } });

    await act(async () => {
      jest.advanceTimersByTime(1600);
      await Promise.resolve();
    });

    expect(screen.getByText('[ SAVE FAILED ]')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Autosave failed. Your text is kept.');
    expect(titleInput.value).toBe('Unsaved Important Edit');

    await act(async () => {
      jest.advanceTimersByTime(3100);
      await Promise.resolve();
    });
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(screen.getByText('[ STAMPED ]')).toBeInTheDocument();

    fireEvent.change(titleInput, { target: { value: 'Final Flush Edit' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close editor' }));
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(3);
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Final Flush Edit' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
    consoleSpy.mockRestore();
  });
});

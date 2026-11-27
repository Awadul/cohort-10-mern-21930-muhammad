import { render, screen, fireEvent } from '@testing-library/react';
import NoteCard, { type NoteCardProps } from '../components/NoteCard';

describe('NoteCard Component', () => {
  const sampleNote: NoteCardProps['note'] = {
    id: 'note-123',
    userId: 'user-1',
    title: 'Design System Discussion',
    content: '<p>Discussing <strong>typography</strong> and colors.</p>',
    isPinned: false,
    tags: ['design', 'ui'],
    color: 'teal',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  it('renders title, plain text preview, and tags correctly', () => {
    render(<NoteCard note={sampleNote} onSelect={() => { }} onTogglePin={() => { }} onDelete={() => { }} />);

    expect(screen.getByText('Design System Discussion')).toBeInTheDocument();
    expect(screen.getByText(/Discussing typography and colors/i)).toBeInTheDocument();
    expect(screen.getByText('#design')).toBeInTheDocument();
    expect(screen.getByText('#ui')).toBeInTheDocument();
  });

  it('invokes onSelect when card is clicked', () => {
    let selectedNote: NoteCardProps['note'] | null = null;
    render(
      <NoteCard
        note={sampleNote}
        onSelect={(n) => {
          selectedNote = n;
        }}
        onTogglePin={() => { }}
        onDelete={() => { }}
      />
    );

    fireEvent.click(screen.getByText('Design System Discussion'));
    expect(selectedNote).toBe(sampleNote);
  });

  it('invokes onTogglePin with inverted pin status when pin button is clicked', () => {
    let toggledPinStatus: boolean | null = null;
    render(
      <NoteCard
        note={sampleNote}
        onSelect={() => { }}
        onTogglePin={(_id, status) => {
          toggledPinStatus = status;
        }}
        onDelete={() => { }}
      />
    );

    fireEvent.click(screen.getByLabelText(/Pin note/i));
    expect(toggledPinStatus).toBe(true);
  });

  it('shows confirmation prompt and confirms deletion', () => {
    let deletedId: string | null = null;
    render(
      <NoteCard
        note={sampleNote}
        onSelect={() => { }}
        onTogglePin={() => { }}
        onDelete={(id) => {
          deletedId = id;
        }}
      />
    );

    fireEvent.click(screen.getByLabelText(/More actions/i));
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete note/i }));
    expect(screen.getByText(/Delete this note\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Delete'));
    expect(deletedId).toBe('note-123');
  });

  it('renders semantic stage badge without decorative color icon', () => {
    const { container } = render(
      <NoteCard
        note={{ ...sampleNote, status: 'in_progress' }}
        onSelect={() => { }}
        onTogglePin={() => { }}
        onDelete={() => { }}
      />
    );

    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(container.querySelector('.iconBadge')).not.toBeInTheDocument();
  });

  it('triggers onArchive when Archive note is chosen from the card menu', () => {
    const onArchive = jest.fn();
    render(
      <NoteCard
        note={sampleNote}
        onSelect={() => { }}
        onTogglePin={() => { }}
        onDelete={() => { }}
        onArchive={onArchive}
      />
    );

    fireEvent.click(screen.getByLabelText(/More actions/i));
    fireEvent.click(screen.getByRole('menuitem', { name: /Archive note/i }));
    expect(onArchive).toHaveBeenCalledWith(sampleNote);
  });

  it('keeps stage chip non-interactive and moves stage in one action from card menu', () => {
    const onChangeStatus = jest.fn();
    render(
      <NoteCard
        note={{ ...sampleNote, status: 'todo' }}
        onSelect={jest.fn()}
        onTogglePin={jest.fn()}
        onDelete={jest.fn()}
        onChangeStatus={onChangeStatus}
      />
    );

    const stageChip = screen.getByText('To Do');
    expect(stageChip.tagName).toBe('SPAN');
    expect(stageChip.closest('button')).toBeNull();

    fireEvent.click(screen.getByLabelText('More actions'));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'In Progress' }));
    expect(onChangeStatus).toHaveBeenCalledWith({ ...sampleNote, status: 'todo' }, 'in_progress');
  });
});

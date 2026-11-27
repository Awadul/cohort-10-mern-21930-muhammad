import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import QuickAddBar from '../components/QuickAddBar';

describe('QuickAddBar Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts collapsed and focuses input synchronously inside pill click with zero timers', () => {
    render(<QuickAddBar activeTag="" onQuickCreate={jest.fn()} />);
    const pill = screen.getByRole('button', { name: /Quick add a note/i });
    expect(pill).toBeInTheDocument();

    fireEvent.click(pill);
    const input = screen.getByLabelText('Quick note input');
    expect(document.activeElement).toBe(input);
  });

  it('focuses input synchronously on q shortcut and stays open after Enter save', async () => {
    const handleCreateMock = jest.fn().mockResolvedValue(undefined);
    render(<QuickAddBar activeTag="work" onQuickCreate={handleCreateMock} />);

    fireEvent.keyDown(window, { key: 'q' });
    const input = screen.getByLabelText('Quick note input') as HTMLInputElement;
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'Buy more coffee' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(handleCreateMock).toHaveBeenCalledWith('Buy more coffee', 'work');
      expect(input.value).toBe('');
      expect(document.activeElement).toBe(input);
    });

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();
  });

  it('ignores q shortcut when focus is inside an input, TipTap contenteditable, or open dialog', () => {
    render(
      <div>
        <input aria-label="Other input" />
        <div contentEditable={true} className="ProseMirror" data-testid="tiptap-editable" />
        <QuickAddBar activeTag="" onQuickCreate={jest.fn()} />
      </div>
    );

    const otherInput = screen.getByLabelText('Other input');
    otherInput.focus();
    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();

    const editable = screen.getByTestId('tiptap-editable');
    fireEvent.keyDown(editable, { key: 'q', bubbles: true });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    otherInput.blur();
    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();
    document.body.removeChild(dialog);
  });

  it('defaults to no stage and provides a one-tap Add to board toggle for To Do', async () => {
    const handleCreateMock = jest.fn().mockResolvedValue(undefined);
    render(<QuickAddBar activeTag="" onQuickCreate={handleCreateMock} />);

    fireEvent.click(screen.getByRole('button', { name: /Quick add a note/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add to board/i }));

    const input = screen.getByLabelText('Quick note input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Ship release' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(handleCreateMock).toHaveBeenCalledWith('Ship release', '', 'todo');
    });

    fireEvent.change(screen.getByLabelText('Board stage'), { target: { value: 'in_progress' } });
    fireEvent.change(input, { target: { value: 'Active work' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(handleCreateMock).toHaveBeenCalledWith('Active work', '', 'in_progress');
    });
  });

  it('preserves input and shows alert when quick create fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const handleCreateMock = jest.fn().mockRejectedValue(new Error('Network error'));
    render(<QuickAddBar activeTag="" onQuickCreate={handleCreateMock} />);

    fireEvent.click(screen.getByRole('button', { name: /Quick add a note/i }));
    const input = screen.getByLabelText('Quick note input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Unsaved idea' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to save note. Try again.');
      expect(input.value).toBe('Unsaved idea');
    });
    consoleSpy.mockRestore();
  });
});

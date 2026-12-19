import { render, screen, fireEvent, act } from '@testing-library/react';
import UndoToast from '../components/UndoToast';

describe('UndoToast Component', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders note title without a countdown badge', () => {
    render(
      <UndoToast
        noteTitle="Meeting Prep"
        onUndo={jest.fn()}
        onDismiss={jest.fn()}
        durationMs={5000}
      />
    );

    expect(screen.getByText('Meeting Prep')).toBeInTheDocument();
    expect(screen.queryByText('5s')).not.toBeInTheDocument();
  });

  it('announces politely instead of as an alert', () => {
    render(
      <UndoToast
        noteTitle="Meeting Prep"
        onUndo={jest.fn()}
        onDismiss={jest.fn()}
      />
    );

    const message = screen.getByText('Meeting Prep').closest('[aria-live]');
    expect(message).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('calls onUndo when Undo button is clicked', () => {
    const handleUndo = jest.fn();
    render(
      <UndoToast
        noteTitle="Architecture Notes"
        onUndo={handleUndo}
        onDismiss={jest.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /undo/i }));
    expect(handleUndo).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when close button is clicked', () => {
    const handleDismiss = jest.fn();
    render(
      <UndoToast
        noteTitle="Temporary Note"
        onUndo={jest.fn()}
        onDismiss={handleDismiss}
      />
    );

    fireEvent.click(screen.getByLabelText('Dismiss toast'));
    expect(handleDismiss).toHaveBeenCalledTimes(1);
  });

  it('automatically triggers onDismiss when the timer expires', () => {
    const handleDismiss = jest.fn();
    render(
      <UndoToast
        noteTitle="Expiring Note"
        onUndo={jest.fn()}
        onDismiss={handleDismiss}
        durationMs={3000}
      />
    );

    act(() => {
      jest.advanceTimersByTime(3100);
    });

    expect(handleDismiss).toHaveBeenCalled();
  });

  it('pauses the timer while the pointer is on the toast', () => {
    const handleDismiss = jest.fn();
    render(
      <UndoToast
        noteTitle="Paused Note"
        onUndo={jest.fn()}
        onDismiss={handleDismiss}
        durationMs={3000}
      />
    );

    const toast = screen.getByText('Paused Note').closest('[aria-live]') as HTMLElement;
    fireEvent.mouseEnter(toast);
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(handleDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(toast);
    act(() => {
      jest.advanceTimersByTime(3100);
    });
    expect(handleDismiss).toHaveBeenCalled();
  });
});

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getJimSurpriseReaction, JIM_SURPRISES } from '#/domain/jim-surprises.ts';

import { JimSurpriseModal } from './jim-surprise-modal.tsx';

function getSurprise(id: (typeof JIM_SURPRISES)[number]['id']) {
  const found = JIM_SURPRISES.find((item) => item.id === id);
  if (!found) throw new Error(`Missing surprise ${id}`);
  return found;
}

function mockReducedMotion(enabled: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: enabled && query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('JimSurpriseModal', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });
  });

  it('renders nothing when surprise is null', () => {
    const { container } = render(<JimSurpriseModal surprise={null} onClose={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('plays a distinct reaction for every surprise button, calls onAccept once, and auto-closes once', () => {
    vi.useFakeTimers();

    for (const surprise of JIM_SURPRISES) {
      const onAccept = vi.fn();
      const onClose = vi.fn();
      const reaction = getJimSurpriseReaction(surprise.id);

      render(<JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />);

      const dialog = screen.getByRole('dialog');
      expect(screen.getByText(surprise.title)).toBeTruthy();
      expect(screen.getByText(surprise.message)).toBeTruthy();
      expect(dialog.querySelector('.\\[view-transition-name\\:jim\\]')).toBeTruthy();

      const button = screen.getByRole('button', { name: surprise.buttonLabel });
      fireEvent.click(button);

      expect(onAccept).toHaveBeenCalledTimes(1);
      expect(onAccept).toHaveBeenCalledWith(surprise);
      expect(onClose).not.toHaveBeenCalled();
      expect(dialog.getAttribute('data-jim-reaction')).toBe(reaction.kind);

      act(() => {
        vi.advanceTimersByTime(reaction.durationMs);
      });
      expect(onClose).toHaveBeenCalledTimes(1);

      cleanup();
    }
  });

  it('skips reaction and does not call onAccept when dismissed via close button or Escape', () => {
    const onAccept = vi.fn();
    const onClose = vi.fn();
    const surprise = getSurprise('surprise-gift');

    render(<JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close surprise' }));

    expect(onAccept).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
    onAccept.mockReset();
    onClose.mockReset();

    render(<JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onAccept).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores repeated taps on the primary action button while reacting', () => {
    vi.useFakeTimers();
    const onAccept = vi.fn();
    const onClose = vi.fn();
    const surprise = getSurprise('surprise-tummy');
    const reaction = getJimSurpriseReaction(surprise.id);

    render(<JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />);
    const button = screen.getByRole('button', { name: surprise.buttonLabel });

    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute('disabled')).toBe(true);

    act(() => {
      vi.advanceTimersByTime(reaction.durationMs * 2);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets the user skip mid-reaction via Close or Escape while navigating Home exactly once', () => {
    vi.useFakeTimers();
    const onAccept = vi.fn();
    const onClose = vi.fn();
    const surprise = getSurprise('surprise-box');
    const reaction = getJimSurpriseReaction(surprise.id);

    render(<JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: surprise.buttonLabel }));

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    // User interrupts mid-reaction via Close button.
    act(() => {
      vi.advanceTimersByTime(150);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close surprise' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Advancing past the original reaction duration must never fire onClose a second time.
    act(() => {
      vi.advanceTimersByTime(reaction.durationMs * 2);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cleans up pending reaction timers if unmounted mid-reaction', () => {
    vi.useFakeTimers();
    const onAccept = vi.fn();
    const onClose = vi.fn();
    const surprise = getSurprise('surprise-sploot');
    const reaction = getJimSurpriseReaction(surprise.id);

    const { unmount } = render(
      <JimSurpriseModal surprise={surprise} onAccept={onAccept} onClose={onClose} />,
    );
    fireEvent.click(screen.getByRole('button', { name: surprise.buttonLabel }));
    expect(onAccept).toHaveBeenCalledTimes(1);

    unmount();

    act(() => {
      vi.advanceTimersByTime(reaction.durationMs * 2);
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('swaps real pixel frames for blep tuck-and-pop-back and box sink reactions', () => {
    vi.useFakeTimers();

    // Fair trade: swaps to surprise-blep-tuck.webp, then pops back to surprise-blep.webp.
    const blep = getSurprise('surprise-blep');
    render(<JimSurpriseModal surprise={blep} onClose={() => {}} />);
    const blepDialog = screen.getByRole('dialog');
    const blepStage = blepDialog.querySelector('[data-jim-frame]');
    expect(blepStage?.getAttribute('data-jim-swap-frame')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: blep.buttonLabel }));
    expect(blepStage?.getAttribute('data-jim-swap-frame')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(360);
    });
    expect(blepStage?.getAttribute('data-jim-swap-frame')).toBeNull();

    cleanup();

    // Cozy: swaps to surprise-box-sink.webp (only ears peeking over the real cardboard box).
    const box = getSurprise('surprise-box');
    render(<JimSurpriseModal surprise={box} onClose={() => {}} />);
    const boxStage = screen.getByRole('dialog').querySelector('[data-jim-frame]');
    expect(boxStage?.getAttribute('data-jim-swap-frame')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: box.buttonLabel }));
    expect(boxStage?.getAttribute('data-jim-swap-frame')).toBe('true');

    cleanup();

    // Accept gift: swaps to surprise-gift-drop.webp (empty mouth) while dropping plush-mouse.webp.
    const gift = getSurprise('surprise-gift');
    render(<JimSurpriseModal surprise={gift} onClose={() => {}} />);
    const giftDialog = screen.getByRole('dialog');
    const giftStage = giftDialog.querySelector('[data-jim-frame]');
    expect(giftStage?.getAttribute('data-jim-swap-frame')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: gift.buttonLabel }));
    expect(giftStage?.getAttribute('data-jim-swap-frame')).toBe('true');
    expect(giftDialog.querySelector('[data-reaction-effect="gift-drop"]')).toBeTruthy();
  });

  it('animates 2-frame biscuits sprite and respects prefers-reduced-motion for idle loop and reactions', () => {
    vi.useFakeTimers();
    const biscuits = getSurprise('surprise-biscuits');
    render(<JimSurpriseModal surprise={biscuits} onClose={() => {}} />);

    const dialog = screen.getByRole('dialog');
    const stage = dialog.querySelector('[data-jim-frame]');
    expect(stage?.getAttribute('data-jim-frame')).toBe('0');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stage?.getAttribute('data-jim-frame')).toBe('1');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stage?.getAttribute('data-jim-frame')).toBe('0');

    cleanup();
    mockReducedMotion(true);

    const onAccept = vi.fn();
    const onClose = vi.fn();
    render(<JimSurpriseModal surprise={biscuits} onAccept={onAccept} onClose={onClose} />);
    const reducedDialog = screen.getByRole('dialog');
    const reducedStage = reducedDialog.querySelector('[data-jim-frame]');
    expect(reducedStage?.getAttribute('data-jim-frame')).toBe('0');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(reducedStage?.getAttribute('data-jim-frame')).toBe('0');

    // Motion-only reactions transition immediately under reduced motion (no empty pause).
    fireEvent.click(screen.getByRole('button', { name: biscuits.buttonLabel }));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
    onAccept.mockReset();
    onClose.mockReset();

    // Static frame-swap / overlay reactions hold briefly so the static payoff registers.
    const gift = getSurprise('surprise-gift');
    const giftReaction = getJimSurpriseReaction('surprise-gift');
    render(<JimSurpriseModal surprise={gift} onAccept={onAccept} onClose={onClose} />);
    const giftDialog = screen.getByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: gift.buttonLabel }));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(giftDialog.querySelector('[data-jim-frame]')?.getAttribute('data-jim-swap-frame')).toBe(
      'true',
    );
    expect(giftDialog.querySelector('[data-reaction-effect="gift-drop"]')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(giftReaction.reducedMotionDurationMs);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

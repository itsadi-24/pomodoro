import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModeTabs } from './ModeTabs';

const counts = { day: '2026-12-21', focus: 3, short: 2, long: 0 };

describe('ModeTabs', () => {
  it('shows each mode with today\'s count chip, including 0', () => {
    render(<ModeTabs mode="short" counts={counts} onSelect={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Focus 3' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Short 2' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Long 0' })).toBeTruthy();
  });

  it('marks only the active tab selected', () => {
    render(<ModeTabs mode="short" counts={counts} onSelect={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Short 2' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Focus 3' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tab', { name: 'Long 0' }).getAttribute('aria-selected')).toBe('false');
  });

  it('selects a mode on click', () => {
    const onSelect = vi.fn();
    render(<ModeTabs mode="focus" counts={counts} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Long 0' }));
    expect(onSelect).toHaveBeenCalledWith('long');
  });
});

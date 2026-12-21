import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { SettingsPanel } from './SettingsPanel';

beforeEach(() => {
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
});

describe('SettingsPanel', () => {
  it('clamps a typed focus duration on blur', () => {
    render(<SettingsPanel />);
    const input = screen.getByLabelText('Focus (min)') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '200' } });
    fireEvent.blur(input);
    expect(useSettings.getState().durations.focus).toBe(180);
    expect(input.value).toBe('180');
  });

  it('ignores non-numeric input and restores the previous value', () => {
    render(<SettingsPanel />);
    const input = screen.getByLabelText('Focus (min)') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.blur(input);
    expect(useSettings.getState().durations.focus).toBe(25);
    expect(input.value).toBe('25');
  });

  it('toggling auto-start breaks updates the store', () => {
    render(<SettingsPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Auto-start breaks' }));
    expect(useSettings.getState().autoStartBreaks).toBe(true);
  });
});

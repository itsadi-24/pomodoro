import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { stubViewport } from '@/test/matchMedia';
import { useSettings } from '@/stores/settings';
import { useUi } from '@/stores/ui';
import { Drawer, openDrawer } from './Drawer';

const slots = {
  today: <input aria-label="field" />,
  tasks: <p>tasks slot</p>,
  stats: <p>stats slot</p>,
  sounds: <p>sounds slot</p>,
  looks: <p>looks slot</p>,
  settings: <p>settings slot</p>,
};

beforeEach(() => {
  useSettings.setState({ drawerOpen: true, drawerTab: 'today' });
  useUi.setState({ sheet: null, menuOpen: 0 });
});
afterEach(() => vi.unstubAllGlobals());

describe('Drawer', () => {
  it('shows the remembered tab', () => {
    useSettings.setState({ drawerTab: 'looks' });
    render(<Drawer {...slots} />);
    expect(screen.getByText('looks slot')).toBeTruthy();
    expect(screen.queryByLabelText('field')).toBeNull();
  });

  it('clicking the Stats tab sets drawerTab and shows it', () => {
    render(<Drawer {...slots} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Stats' }));
    expect(useSettings.getState().drawerTab).toBe('stats');
    expect(screen.getByText('stats slot')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Stats' }).getAttribute('aria-selected')).toBe('true');
  });

  it('the close button sets drawerOpen=false', () => {
    render(<Drawer {...slots} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close drawer' }));
    expect(useSettings.getState().drawerOpen).toBe(false);
  });

  it('Esc closes it', () => {
    render(<Drawer {...slots} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useSettings.getState().drawerOpen).toBe(false);
  });

  it('Esc closes the shortcut sheet first, leaving the drawer open', () => {
    useUi.setState({ sheet: 'shortcuts' });
    render(<Drawer {...slots} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useSettings.getState().drawerOpen).toBe(true);
  });

  it('Esc already handled by something inside (a menu, an inline edit) leaves it open', () => {
    render(<Drawer {...slots} />);
    const ev = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    ev.preventDefault();
    window.dispatchEvent(ev);
    expect(useSettings.getState().drawerOpen).toBe(true);
  });

  it('openDrawer opens it, at a tab if given', () => {
    useSettings.setState({ drawerOpen: false, drawerTab: 'looks' });
    openDrawer();
    expect(useSettings.getState()).toMatchObject({ drawerOpen: true, drawerTab: 'looks' });
    useSettings.setState({ drawerOpen: false });
    openDrawer('sounds');
    expect(useSettings.getState()).toMatchObject({ drawerOpen: true, drawerTab: 'sounds' });
  });

  it('Esc while typing in a field inside only blurs the field', () => {
    render(<Drawer {...slots} />);
    const field = screen.getByLabelText('field');
    field.focus();
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(useSettings.getState().drawerOpen).toBe(true);
    expect(document.activeElement).not.toBe(field);
  });

  it('overlays as a modal dialog labelled Panel below 1100 px', () => {
    stubViewport(false);
    render(<Drawer {...slots} />);
    const d = screen.getByRole('dialog', { name: 'Panel' });
    expect(d.getAttribute('aria-modal')).toBe('true');
  });

  it('docks as a complementary region labelled Panel at 1100 px and up', () => {
    stubViewport(true);
    render(<Drawer {...slots} />);
    expect(screen.getByRole('complementary', { name: 'Panel' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opening the overlay moves focus to the active tab', () => {
    stubViewport(false);
    useSettings.setState({ drawerOpen: false, drawerTab: 'looks' });
    render(<Drawer {...slots} />);
    act(() => openDrawer());
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Looks' }));
  });
});

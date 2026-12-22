import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { stubViewport } from '@/test/matchMedia';
import { useSettings } from '@/stores/settings';
import { useUi } from '@/stores/ui';
import { Drawer, openDrawer } from './Drawer';
import { NavBar } from './NavBar';

const slots = {
  tasks: <input aria-label="field" />,
  stats: <p>stats slot</p>,
  sounds: <p>sounds slot</p>,
  looks: <p>looks slot</p>,
  settings: <p>settings slot</p>,
};

beforeEach(() => {
  useSettings.setState({ drawerOpen: true, drawerTab: 'tasks' });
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

  it('the nav bar switches panels, marks the open one, and closes it on a second press', () => {
    render(
      <>
        <Drawer {...slots} />
        <NavBar faded={false} />
      </>,
    );
    const stats = screen.getByRole('button', { name: 'Stats' });
    fireEvent.click(stats);
    expect(useSettings.getState().drawerTab).toBe('stats');
    expect(screen.getByText('stats slot')).toBeTruthy();
    expect(stats.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Tasks' }).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(stats);
    expect(useSettings.getState().drawerOpen).toBe(false);
  });

  it('the close button sets drawerOpen=false', () => {
    render(<Drawer {...slots} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }));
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

  it('overlays as a dialog labelled Panel below 1100 px, not modal: the nav bar stays usable', () => {
    stubViewport(false);
    render(<Drawer {...slots} />);
    expect(screen.getByRole('dialog', { name: 'Panel' }).hasAttribute('aria-modal')).toBe(false);
  });

  it('docks as a complementary region labelled Panel at 1100 px and up', () => {
    stubViewport(true);
    render(<Drawer {...slots} />);
    expect(screen.getByRole('complementary', { name: 'Panel' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opening the overlay moves focus into it; closing hands it back to the nav button', () => {
    stubViewport(false);
    useSettings.setState({ drawerOpen: false, drawerTab: 'looks' });
    render(
      <>
        <Drawer {...slots} />
        <NavBar faded={false} />
      </>,
    );
    act(() => openDrawer());
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Looks' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Looks' }));
  });
});

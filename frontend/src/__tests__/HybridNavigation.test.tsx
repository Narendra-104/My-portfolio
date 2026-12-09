import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';

vi.mock('../lib/db', () => ({
  checkSupabaseHealth: vi.fn().mockResolvedValue({
    connected: false,
    tables: { projects: false, certificates: false, portfolio_settings: false },
    storage: false,
  }),
  fetchProjects: vi.fn().mockResolvedValue([]),
  fetchCertificates: vi.fn().mockResolvedValue([]),
  fetchPortfolioSetting: vi.fn().mockResolvedValue(null),
  upsertPortfolioSetting: vi.fn().mockResolvedValue(true),
  insertContactMessage: vi.fn().mockResolvedValue(true),
  logVisitor: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../hooks/useVisitorTracker', () => ({
  useVisitorTracker: () => {},
}));

describe('Hybrid Portfolio Navigation', () => {
  beforeEach(() => {
    window.location.hash = '';
    localStorage.clear();
    sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('renders all major sections in one continuous page and uses anchor links in navbar', async () => {
    const { container } = render(<App />);

    for (const id of ['home', 'about', 'projects', 'experience', 'resume', 'certificates', 'contact']) {
      await waitFor(() => {
        expect(container.querySelector(`#${id}`)).toBeInTheDocument();
      });
      const desktopLink = document.getElementById(`nav-link-${id}`);
      expect(desktopLink).toHaveAttribute('href', `#${id}`);
    }
  });

  it('updates active navigation item and scrolls when clicking a section tab', async () => {
    render(<App />);

    const projectsLink = document.getElementById('nav-link-projects')!;
    fireEvent.click(projectsLink);

    await waitFor(() => {
      expect(projectsLink).toHaveAttribute('aria-current', 'location');
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });
    expect(window.location.hash).toBe('#projects');
  });

  it('supports direct section hash links on initial load', async () => {
    window.location.hash = '#contact';
    render(<App />);

    const contactLink = document.getElementById('nav-link-contact')!;
    expect(contactLink).toHaveAttribute('aria-current', 'location');

    await waitFor(() => {
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });
  });
});

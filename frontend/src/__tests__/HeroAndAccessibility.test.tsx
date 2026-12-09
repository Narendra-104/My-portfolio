import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import axe from 'axe-core';
import Hero from '../components/sections/Hero';
import Footer from '../components/layout/Footer';

vi.mock('../lib/db', () => ({
  fetchPortfolioSetting: vi.fn().mockResolvedValue(null),
  upsertPortfolioSetting: vi.fn().mockResolvedValue(true),
  uploadImageToSupabase: vi.fn().mockResolvedValue(null),
}));

describe('Hero Portrait & Footer Accessibility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('normalizes legacy broken /src/assets/ng(1).jpeg portrait paths to bundled portrait', () => {
    localStorage.setItem(
      'portfolio_custom_profile',
      JSON.stringify({
        name: 'Narendra Gond',
        role: 'Aspiring Software Developer',
        tagline: 'CSE Student',
        statusTag: 'Available',
        avatarImage: '/src/assets/ng(1).jpeg',
      })
    );

    render(<Hero onNavigate={vi.fn()} isOwner={false} />);
    const img = screen.getByRole('img', { name: /Narendra Gond/i }) as HTMLImageElement;
    expect(img.getAttribute('src')).toBeTruthy();
    expect(img.getAttribute('src')).not.toContain('/src/assets/ng(1).jpeg');
  });

  it('allows direct LinkedIn and GitHub navigation for visitors and triggers modals for owners', () => {
    const onShowLinkedin = vi.fn();
    const onShowGithub = vi.fn();

    const { rerender } = render(
      <Footer
        onNavigate={vi.fn()}
        isOwner={false}
        onShowLinkedinId={onShowLinkedin}
        onShowGithubId={onShowGithub}
      />
    );

    const linkedinLink = screen.getByRole('link', { name: 'LinkedIn' });
    const githubLink = screen.getByRole('link', { name: 'GitHub' });

    expect(linkedinLink).toHaveAttribute('href', 'https://linkedin.com/in/narendra-gond-83a050329');
    expect(githubLink).toHaveAttribute('href', 'https://github.com/Narendra-104');

    fireEvent.click(linkedinLink);
    fireEvent.click(githubLink);
    expect(onShowLinkedin).not.toHaveBeenCalled();
    expect(onShowGithub).not.toHaveBeenCalled();

    rerender(
      <Footer
        onNavigate={vi.fn()}
        isOwner={true}
        onShowLinkedinId={onShowLinkedin}
        onShowGithubId={onShowGithub}
      />
    );

    fireEvent.click(screen.getByRole('link', { name: 'LinkedIn' }));
    fireEvent.click(screen.getByRole('link', { name: 'GitHub' }));
    expect(onShowLinkedin).toHaveBeenCalledTimes(1);
    expect(onShowGithub).toHaveBeenCalledTimes(1);
  });

  it('passes axe-core WCAG checks on Hero and Footer', async () => {
    const { container } = render(
      <main>
        <Hero onNavigate={vi.fn()} isOwner={false} />
        <Footer onNavigate={vi.fn()} isOwner={false} />
      </main>
    );

    const results = await axe.run(container, {
      rules: {
        // JSDOM does not compute CSS color contrast; tested in real Chrome via Playwright + axe-core
        'color-contrast': { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });
});

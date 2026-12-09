import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Contact from '../components/sections/Contact';

const insertContactMessageMock = vi.fn();

vi.mock('../lib/db', () => ({
  insertContactMessage: (...args: any[]) => insertContactMessageMock(...args),
}));

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
}));

describe('Contact Section', () => {
  beforeEach(() => {
    localStorage.clear();
    insertContactMessageMock.mockReset();
    vi.restoreAllMocks();
  });

  it('displays canonical email and direct LinkedIn/GitHub links for visitors', () => {
    render(<Contact isOwner={false} />);
    expect(screen.getByText('narendragond014@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Public Profiles: Direct Access')).toBeInTheDocument();

    const visitLinks = screen.getAllByRole('link', { name: /Visit Profile/i });
    expect(visitLinks).toHaveLength(2);
    expect(visitLinks[0]).toHaveAttribute('href', 'https://linkedin.com/in/narendra-gond-83a050329');
    expect(visitLinks[1]).toHaveAttribute('href', 'https://github.com/Narendra-104');
  });

  it('validates invalid email and short message before submitting', async () => {
    render(<Contact isOwner={false} />);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'bad-email' } });
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: 'Hello there, testing contact!' } });

    fireEvent.click(screen.getByRole('button', { name: /Transmit Message/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email address/i);
    expect(insertContactMessageMock).not.toHaveBeenCalled();
  });

  it('does not show fake success when database persistence fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('No backend')));
    insertContactMessageMock.mockResolvedValue(false);

    render(<Contact isOwner={false} />);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Alice Smith' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'alice@example.com' } });
    fireEvent.change(screen.getByLabelText(/Message/i), {
      target: { value: 'Hi Narendra, reaching out regarding an internship role.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Transmit Message/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to save message/i);
    expect(screen.queryByText(/Message Sent Successfully/i)).not.toBeInTheDocument();
  });

  it('submits and shows success when Supabase persists message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }));
    insertContactMessageMock.mockResolvedValue(true);

    render(<Contact isOwner={false} />);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Alice Smith' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'alice@example.com' } });
    fireEvent.change(screen.getByLabelText(/Message/i), {
      target: { value: 'Hi Narendra, reaching out regarding an internship role.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Transmit Message/i }));

    await waitFor(() => {
      expect(screen.getByText(/Message Sent Successfully/i)).toBeInTheDocument();
    });
    expect(insertContactMessageMock).toHaveBeenCalledTimes(1);
  });
});

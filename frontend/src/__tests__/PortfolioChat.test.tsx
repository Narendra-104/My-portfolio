import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PortfolioChat from '../components/ai/PortfolioChat';

vi.mock('../lib/db', () => ({
  fetchProjects: vi.fn().mockResolvedValue([]),
  fetchCertificates: vi.fn().mockResolvedValue([]),
  fetchPortfolioSetting: vi.fn().mockResolvedValue(null),
}));

describe('PortfolioChat AI & Voice Assistant', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders welcome message and sends query with conversation history to /api/chat', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ reply: 'Narendra built VisionTrack and Placement Portal.' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<PortfolioChat />);
    expect(screen.getByText(/Portfolio Assistant 3\.0/i)).toBeInTheDocument();

    const input = screen.getByLabelText('Ask the AI portfolio assistant');
    fireEvent.change(input, { target: { value: 'Tell me about projects' } });
    fireEvent.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      expect(screen.getByText('Narendra built VisionTrack and Placement Portal.')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat',
      expect.objectContaining({
        method: 'POST',
      })
    );
  });

  it('falls back to Marathi local response when backend returns 429 and calls /api/tts when native Marathi voice is absent', async () => {
    const mockPlay = vi.fn().mockResolvedValue(undefined);
    const mockPause = vi.fn();
    const audioInstances: any[] = [];

    vi.stubGlobal('Audio', class {
      src = '';
      paused = false;
      ended = false;
      onplay: any = null;
      onpause: any = null;
      onended: any = null;
      onerror: any = null;
      play = mockPlay;
      pause = mockPause;
      constructor(url: string) {
        this.src = url;
        audioInstances.push(this);
      }
    });

    const createObjUrl = vi.fn().mockReturnValue('blob:mock-mr-audio');
    const revokeObjUrl = vi.fn();
    URL.createObjectURL = createObjUrl;
    URL.revokeObjectURL = revokeObjUrl;

    // Only English voice installed -> must NOT fake Marathi with English voice, must use /api/tts
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'en-US', name: 'Microsoft David' }],
        cancel: vi.fn(),
        speak: vi.fn(),
        resume: vi.fn(),
        paused: false,
      },
    });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/chat') {
        return Promise.resolve({ ok: false, status: 429 });
      }
      if (url === '/api/tts') {
        return Promise.resolve({
          ok: true,
          blob: async () => new Blob(['fake-mp3-bytes'], { type: 'audio/mpeg' }),
        });
      }
      return Promise.resolve({ ok: false });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<PortfolioChat />);

    const input = screen.getByLabelText('Ask the AI portfolio assistant');
    fireEvent.change(input, { target: { value: 'नरेंद्रचे शिक्षण कुठे झाले?' } });
    fireEvent.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      expect(screen.getByText(/JSPM/i)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/tts',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"lang":"mr"'),
        })
      );
      expect(mockPlay).toHaveBeenCalled();
    });

    unmount();
    expect(revokeObjUrl).toHaveBeenCalledWith('blob:mock-mr-audio');
  });

  it('shows inline error instead of alert when browser lacks SpeechRecognition support', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    delete (window as any).SpeechRecognition;
    delete (window as any).webkitSpeechRecognition;

    render(<PortfolioChat />);
    const micBtn = screen.getByLabelText('Start voice input');
    fireEvent.click(micBtn);

    expect(await screen.findByText(/Voice input is not supported in this browser/i)).toBeInTheDocument();
  });
});

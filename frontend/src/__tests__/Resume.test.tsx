import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import axe from 'axe-core';
import Resume from '../components/sections/Resume';
import {
  buildResumeDataFromSources,
  fetchFreshResumeData,
  getCachedResumeData,
  shortenDescription,
} from '../resume/resumeData';
import { AtsResumePreview } from '../resume/AtsResumePreview';
import { ProfessionalResumePreview } from '../resume/ProfessionalResumePreview';
import * as resumePdfGenerator from '../resume/resumePdfGenerator';
import * as db from '../lib/db';

const { generateResumePdf, RESUME_PDF_FILENAMES } = resumePdfGenerator;

vi.mock('../lib/db', () => ({
  fetchProjects: vi.fn().mockResolvedValue(null),
  fetchCertificates: vi.fn().mockResolvedValue(null),
  fetchPortfolioSetting: vi.fn().mockResolvedValue(null),
  upsertPortfolioSetting: vi.fn().mockResolvedValue(true),
  uploadImageToSupabase: vi.fn().mockResolvedValue(null),
}));

function decodePdfBytes(buffer: ArrayBuffer): string {
  return new TextDecoder('latin1').decode(new Uint8Array(buffer));
}

function extractSearchablePdfText(buffer: ArrayBuffer): string {
  const raw = decodePdfBytes(buffer);
  const gidToUnicode = new Map<string, string>();

  // Parse all /ToUnicode bfchar mappings (<gid><utf16be>) embedded by jsPDF for CID TTF fonts
  const cmapBlocks = raw.matchAll(/beginbfchar([\s\S]*?)endbfchar/g);
  for (const block of cmapBlocks) {
    const pairs = block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g);
    for (const pair of pairs) {
      const gid = pair[1].toUpperCase().padStart(4, '0');
      const codeHex = pair[2];
      let decoded = '';
      for (let i = 0; i + 3 < codeHex.length; i += 4) {
        decoded += String.fromCharCode(parseInt(codeHex.slice(i, i + 4), 16));
      }
      gidToUnicode.set(gid, decoded);
    }
  }

  const chunks: string[] = [];
  const streams = raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g);
  for (const s of streams) {
    const body = s[1];
    // ASCII WinAnsi literal strings
    for (const lit of body.matchAll(/\(([^()\r\n]+)\)\s*Tj/g)) {
      chunks.push(lit[1].replace(/\\([()\\])/g, '$1'));
    }
    // Identity-H CID hex strings mapped through /ToUnicode CMap
    for (const hexTj of body.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)) {
      const hex = hexTj[1].toUpperCase();
      let str = '';
      for (let i = 0; i + 3 < hex.length; i += 4) {
        const gid = hex.slice(i, i + 4);
        str += gidToUnicode.get(gid) ?? '';
      }
      if (str) chunks.push(str);
    }
  }

  return chunks.join('\n');
}

describe('Dynamic Dual-Format Resume Generator', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(db.fetchProjects).mockResolvedValue(null);
    vi.mocked(db.fetchCertificates).mockResolvedValue(null);
    vi.mocked(db.fetchPortfolioSetting).mockResolvedValue(null);

    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock-resume-pdf'),
      });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('synchronizes dynamically with added, edited, and deleted projects, skills, certifications, and education', async () => {
    // 1. Add custom project, skill, certificate, and updated education
    localStorage.setItem(
      'portfolio_custom_projects',
      JSON.stringify([
        {
          id: 'p-live-1',
          title: 'Sentinel Cloud Monitor',
          category: 'Cloud & AI',
          description: 'Real-time anomaly detection pipeline for distributed microservices.',
          longDescription: '',
          image: '',
          tags: ['TypeScript', 'Node.js', 'Gemini API'],
          github: 'https://github.com/Narendra-104/sentinel-monitor',
          link: 'https://sentinel.example.com',
        },
      ]),
    );
    localStorage.setItem(
      'portfolio_custom_skills',
      JSON.stringify({
        column1: ['C++', 'Rust', 'Algorithms'],
        column2: ['React 19', 'PostgreSQL', 'Docker'],
      }),
    );
    localStorage.setItem(
      'portfolio_custom_certificates',
      JSON.stringify([
        {
          id: 'c-live-1',
          title: 'AWS Certified Cloud Practitioner',
          issuer: 'Amazon Web Services',
          date: 'Jan 2026',
          certId: 'AWS-1234',
          image: '',
          verifyUrl: 'https://aws.amazon.com/verify/1234',
        },
      ]),
    );
    localStorage.setItem(
      'portfolio_custom_achievements',
      JSON.stringify(['Winner - National AI Sprint 2026']),
    );
    localStorage.setItem(
      'portfolio_custom_about',
      JSON.stringify({
        journey: 'Updated systems and full-stack builder.',
        careerObjective: 'Build resilient cloud-native platforms.',
        education: {
          institution: 'MIT Academy of Engineering, Pune',
          degree: 'B.Tech Computer Engineering',
          cgpa: '9.42 / 10',
          period: '2022 - 2026',
          honors: ['Smart India Hackathon Finalist 2025'],
          details: 'Dean Merit List Scholar',
        },
      }),
    );

    const addedData = await fetchFreshResumeData();
    expect(addedData.projects.map((p) => p.title)).toContain('Sentinel Cloud Monitor');
    expect(addedData.allSkills).toEqual(
      expect.arrayContaining(['Rust', 'Docker', 'PostgreSQL']),
    );
    expect(addedData.certificates.map((c) => c.title)).toContain(
      'AWS Certified Cloud Practitioner',
    );
    expect(addedData.education.cgpa).toBe('9.42 / 10');
    expect(addedData.education.honors).toContain('Smart India Hackathon Finalist 2025');
    // Education honors must NOT be duplicated into Achievements & Competitions
    expect(addedData.achievements).not.toContain('Smart India Hackathon Finalist 2025');
    expect(addedData.achievements).toContain('Winner - National AI Sprint 2026');

    // 2. Edit the project
    localStorage.setItem(
      'portfolio_custom_projects',
      JSON.stringify([
        {
          id: 'p-live-1',
          title: 'Sentinel Cloud Monitor v2',
          category: 'Cloud & AI',
          description: 'Upgraded multi-region telemetry engine.',
          longDescription: '',
          image: '',
          tags: ['TypeScript', 'Kubernetes'],
        },
      ]),
    );
    const editedData = getCachedResumeData();
    expect(editedData.projects[0].title).toBe('Sentinel Cloud Monitor v2');

    // 3. Delete all custom projects (empty array must remain empty rather than resurrecting defaults)
    localStorage.setItem('portfolio_custom_projects', JSON.stringify([]));
    const deletedData = await fetchFreshResumeData();
    expect(deletedData.projects).toHaveLength(0);
  });

  it('renders identical verified information in ATS and Professional previews with zero profile photos', () => {
    const data = buildResumeDataFromSources({
      profile: {
        name: 'Narendra Gond',
        role: 'Full-Stack & AI Engineer',
      },
      skills: {
        column1: ['Java', 'Python'],
        column2: ['React', 'Supabase'],
      },
      projects: [
        {
          id: 'p1',
          title: 'Campus Connect Platform',
          category: 'Full-Stack',
          description: 'Unified student portal with live notifications.',
          longDescription: '',
          image: '',
          tags: ['React', 'Express'],
          github: 'https://github.com/Narendra-104/campus-connect',
        },
      ],
      achievements: ['1st Place Hackathon Winner'],
    });

    const { container: atsContainer } = render(<AtsResumePreview data={data} />);
    const { container: proContainer } = render(<ProfessionalResumePreview data={data} />);

    // Same verified content present in both templates
    for (const expectedText of [
      'Narendra Gond',
      'Full-Stack & AI Engineer',
      'narendragond014@gmail.com',
      'Campus Connect Platform',
      '1st Place Hackathon Winner',
      'Java',
      'Supabase',
    ]) {
      expect(atsContainer.textContent).toContain(expectedText);
      expect(proContainer.textContent).toContain(expectedText);
    }

    // ATS preview has zero images or tables; Professional preview renders portfolio portrait cleanly
    expect(atsContainer.querySelectorAll('img')).toHaveLength(0);
    expect(atsContainer.querySelectorAll('table')).toHaveLength(0);
    const proImgs = proContainer.querySelectorAll('img');
    expect(proImgs).toHaveLength(1);
    expect(proImgs[0].getAttribute('alt')).toBe('Narendra Gond');
    expect(proImgs[0].getAttribute('src')).toBeTruthy();
  });

  it('generates real searchable A4 vector PDFs with clickable URIs and multi-page pagination', async () => {
    const manyProjects = Array.from({ length: 10 }, (_, idx) => ({
      id: `proj_${idx}`,
      title: `Distributed Architecture Project ${idx + 1}`,
      category: 'Systems',
      description:
        'Designed high-throughput REST endpoints, background workers, caching strategies, and automated observability dashboards for production workloads.',
      longDescription: '',
      image: '',
      tags: ['Node.js', 'TypeScript', 'PostgreSQL', 'Redis'],
      github: `https://github.com/Narendra-104/project-${idx + 1}`,
      link: `https://project-${idx + 1}.example.com`,
    }));

    const data = buildResumeDataFromSources({
      projects: manyProjects,
      certificates: [
        {
          id: 'cert_1',
          title: 'Google Cloud Digital Leader',
          issuer: 'Google Cloud',
          date: '2026',
          certId: 'GCL-99',
          image: '',
          verifyUrl: 'https://cloud.google.com/certification/verify/99',
        },
      ],
    });

    const atsPdf = await generateResumePdf(data, 'ats', { save: false });
    const proPdf = await generateResumePdf(data, 'professional', { save: false });

    expect(atsPdf.filename).toBe('Narendra_Gond_ATS_Resume.pdf');
    expect(proPdf.filename).toBe('Narendra_Gond_Professional_Resume.pdf');

    // A4 page size check (210mm x 297mm)
    expect(Math.round(atsPdf.doc.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(atsPdf.doc.internal.pageSize.getHeight())).toBe(297);
    expect(Math.round(proPdf.doc.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(proPdf.doc.internal.pageSize.getHeight())).toBe(297);

    // Multi-page pagination check when explicitly supplying 10+ custom projects
    expect(atsPdf.pageCount).toBeGreaterThanOrEqual(2);
    expect(proPdf.pageCount).toBeGreaterThanOrEqual(2);

    // Standard portfolio content with long descriptions shortens cleanly and fits onto 1 A4 page
    const onePageData = buildResumeDataFromSources({});
    expect(onePageData.summary.length).toBeLessThanOrEqual(195);
    expect(shortenDescription('Short sentence.', 100)).toBe('Short sentence.');
    const atsSingle = await generateResumePdf(onePageData, 'ats', { save: false });
    const proSingle = await generateResumePdf(onePageData, 'professional', { save: false });
    expect(atsSingle.pageCount).toBe(1);
    expect(proSingle.pageCount).toBe(1);

    const atsRaw = decodePdfBytes(atsPdf.arrayBuffer);
    const proRaw = decodePdfBytes(proPdf.arrayBuffer);

    for (const rawPdf of [atsRaw, proRaw]) {
      expect(rawPdf.startsWith('%PDF-')).toBe(true);
      // Verify searchable/selectable text inside PDF stream
      expect(rawPdf).toContain('Narendra Gond');
      expect(rawPdf).toContain('Distributed Architecture Project 1');
      expect(rawPdf).toContain('Distributed Architecture Project 10');
      expect(rawPdf).toContain('Page 1 of');
      // Verify clickable link annotations (/URI)
      expect(rawPdf).toContain('/URI (mailto:narendragond014@gmail.com)');
      expect(rawPdf).toContain('/URI (https://github.com/Narendra-104/project-1)');
      expect(rawPdf).toContain('/URI (https://cloud.google.com/certification/verify/99)');
    }
  });

  it('supports preview, download filenames, refresh, owner-only edit guard, and keyboard modal navigation', async () => {
    window.print = vi.fn();

    try {
      const { rerender } = render(<Resume isOwner={false} />);

      await waitFor(() => {
        expect(screen.getByTestId('resume-last-updated').textContent).toBeTruthy();
      });

      // Visitor sees preview/download/print/refresh, NOT owner Edit Resume button
      expect(screen.queryByRole('button', { name: /Edit Resume/i })).toBeNull();
      expect(screen.getByRole('button', { name: /Preview ATS Resume/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Download ATS Resume/i })).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Preview Professional Resume/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Download Professional Resume/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Print Resume/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Refresh Resume Data/i })).toBeInTheDocument();

      // Preview ATS Resume opens modal dialog cleanly and closes with Escape
      fireEvent.click(screen.getByRole('button', { name: /Preview ATS Resume/i }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(dialog.textContent).toContain(RESUME_PDF_FILENAMES.ats);

      fireEvent.keyDown(window, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });

      // Download ATS Resume
      fireEvent.click(screen.getByRole('button', { name: /Download ATS Resume/i }));
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toContain(
          'Narendra_Gond_ATS_Resume.pdf',
        );
      });

      // Download Professional Resume
      fireEvent.click(screen.getByRole('button', { name: /Download Professional Resume/i }));
      await waitFor(() => {
        expect(screen.getByRole('status').textContent).toContain(
          'Narendra_Gond_Professional_Resume.pdf',
        );
      });

      // Print triggers normal-flow print portal & cleans up on afterprint
      fireEvent.click(screen.getByRole('button', { name: /Print Resume/i }));
      expect(window.print).toHaveBeenCalledTimes(1);
      expect(document.getElementById('resume-print-root')).toBeInTheDocument();
      fireEvent(window, new Event('afterprint'));
      expect(document.getElementById('resume-print-root')).toBeNull();

      // Secondary buttons maintain >=42px touch targets
      const refreshBtn = screen.getByRole('button', { name: /Refresh Resume Data/i });
      expect(refreshBtn.className).toContain('min-h-[42px]');
      const atsTab = screen.getByRole('tab', { name: 'ATS Resume' });
      expect(atsTab.className).toContain('min-h-[42px]');

      // Owner mode shows Edit Resume button
      rerender(<Resume isOwner={true} />);
      expect(screen.getAllByRole('button', { name: /Edit Resume/i }).length).toBeGreaterThan(0);
    } finally {
      for (const fname of Object.values(RESUME_PDF_FILENAMES)) {
        const fpath = path.resolve(process.cwd(), fname);
        if (fs.existsSync(fpath)) {
          fs.rmSync(fpath, { force: true });
        }
      }
    }
  });

  it('handles sync errors gracefully without crashing and updates via Refresh button', async () => {
    vi.mocked(db.fetchProjects).mockRejectedValueOnce(new Error('Network offline'));

    render(<Resume isOwner={false} />);

    await waitFor(() => {
      expect(db.fetchProjects).toHaveBeenCalled();
    });

    // Push a newly updated project in localStorage and trigger manual refresh
    localStorage.setItem(
      'portfolio_custom_projects',
      JSON.stringify([
        {
          id: 'fresh-proj',
          title: 'Refreshed Realtime Engine',
          category: 'Backend',
          description: 'Synchronized on demand.',
          longDescription: '',
          image: '',
          tags: ['Go', 'gRPC'],
        },
      ]),
    );

    vi.mocked(db.fetchProjects).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: /Refresh Resume Data/i }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/synchronized/i);
    });
    expect(screen.getByText(/Refreshed Realtime Engine/i)).toBeInTheDocument();

    // Error state alert renders cleanly if PDF compilation throws
    vi.spyOn(resumePdfGenerator, 'generateResumePdf').mockRejectedValueOnce(
      new Error('Mock PDF failure'),
    );
    fireEvent.click(screen.getByRole('button', { name: /Download ATS Resume/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Mock PDF failure');
    });
  });

  it('moves focus into preview modal, traps Tab/Shift+Tab inside dialog, and restores focus on close', async () => {
    render(<Resume isOwner={false} />);

    const triggerBtn = await screen.findByRole('button', { name: /Preview ATS Resume/i });
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    fireEvent.click(triggerBtn);
    const dialog = await screen.findByRole('dialog');

    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });

    const buttonsInside = Array.from(dialog.querySelectorAll('button'));
    expect(buttonsInside.length).toBeGreaterThanOrEqual(4);
    const firstBtn = buttonsInside[0];
    const lastBtn = buttonsInside[buttonsInside.length - 1];

    // Forward Tab from last button wraps to first button inside modal
    lastBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
    expect(document.activeElement).toBe(firstBtn);

    // Reverse Shift+Tab from first button wraps back to last button inside modal
    firstBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastBtn);

    // Escape closes dialog and restores focus to triggerBtn
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(triggerBtn);
    });
  });

  it('embeds Unicode TTF font and preserves selectable/searchable English, Hindi, and Marathi text in both PDFs', async () => {
    const multilingualData = buildResumeDataFromSources({
      profile: {
        name: 'Narendra Gond',
        role: 'Software Developer - हिंदी व मराठी सहाय्यक',
      },
      about: {
        journey:
          'English Full-Stack Developer. हिंदी सारांश: सॉफ्टवेयर डेवलपर और क्लाउड सिस्टम। मराठी माहिती: पुणे येथे संगणक अभियांत्रिकी शिक्षण.',
        careerObjective: 'Scalable systems in English, हिंदी, आणि मराठी.',
      },
      projects: [
        {
          id: 'multi-1',
          title: 'WeatherGPT - बहुभाषिक हवामान प्रणाली',
          category: 'AI & Web',
          description: 'Supports English, हिंदी संवाद, आणि मराठी आवाज सहाय्य.',
          longDescription: '',
          image: '',
          tags: ['React', 'Node.js', 'Gemini AI'],
          link: 'https://weathergpt-ai-vert.vercel.app/',
        },
      ],
      achievements: ['मराठी व हिंदी तांत्रिक सादरीकरण पुरस्कार'],
    });

    const atsPdf = await generateResumePdf(multilingualData, 'ats', { save: false });
    const proPdf = await generateResumePdf(multilingualData, 'professional', { save: false });

    for (const result of [atsPdf, proPdf]) {
      const raw = decodePdfBytes(result.arrayBuffer);
      expect(raw).toContain('/ToUnicode');
      expect(raw).toContain('/CIDFontType2');

      const extracted = extractSearchablePdfText(result.arrayBuffer);
      expect(extracted.toLowerCase()).toContain('narendra gond');
      expect(extracted).toContain('WeatherGPT');
      // Verify Hindi Devanagari text survives intact & maps back cleanly via ToUnicode CMap
      expect(extracted).toContain('सॉफ्टवेयर');
      expect(extracted).toContain('क्लाउड');
      // Verify Marathi Devanagari text survives intact & maps back cleanly via ToUnicode CMap
      expect(extracted).toContain('मराठी');
      expect(extracted).toContain('अभियांत्रिकी');
      expect(extracted).toContain('पुणे');
    }
  });

  it('passes axe-core WCAG accessibility checks cleanly', async () => {
    const { container } = render(<Resume isOwner={false} />);

    await waitFor(() => {
      expect(screen.getByTestId('resume-last-updated')).toBeInTheDocument();
    });

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

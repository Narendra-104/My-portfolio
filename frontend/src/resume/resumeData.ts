import {
  HERO_DATA,
  ABOUT_DATA,
  RESUME_SKILLS,
  EXPERIENCE_DATA,
  PROJECTS_DATA,
  CERTIFICATES_DATA,
} from '../data';
import { fetchProjects, fetchCertificates, fetchPortfolioSetting } from '../lib/db';
import type { Project, Experience, Education, Certificate } from '../types';

export type ResumeFormat = 'ats' | 'professional';

export const RESUME_PDF_FILENAMES: Record<ResumeFormat, string> = {
  ats: 'Narendra_Gond_ATS_Resume.pdf',
  professional: 'Narendra_Gond_Professional_Resume.pdf',
};

export interface ResumeSkillGroup {
  label: string;
  items: string[];
}

export interface ResumeData {
  name: string;
  role: string;
  statusTag: string;
  avatarImage: string;
  fallbackAvatarImage: string;
  summary: string;
  careerObjective: string;
  contact: {
    email: string;
    location: string;
    linkedinUrl: string;
    linkedinLabel: string;
    githubUrl: string;
    githubLabel: string;
    portfolioUrl: string;
    portfolioLabel: string;
  };
  education: Education;
  skillGroups: ResumeSkillGroup[];
  allSkills: string[];
  experiences: Experience[];
  projects: Project[];
  certificates: Certificate[];
  achievements: string[];
  lastUpdated: string;
  source: 'supabase' | 'local' | 'default';
}

const CANONICAL_EMAIL = 'narendragond014@gmail.com';
const CANONICAL_PORTFOLIO_URL = 'https://my-portfolio-jet-three-17.vercel.app';
const DEFAULT_LOCATION = 'Pune, Maharashtra, India';
const DEFAULT_LINKEDIN_URL = 'https://linkedin.com/in/narendra-gond-83a050329';
const DEFAULT_LINKEDIN_HANDLE = 'narendra-gond-83a050329';
const DEFAULT_GITHUB_URL = 'https://github.com/Narendra-104';
const DEFAULT_GITHUB_HANDLE = 'Narendra-104';

export function normalizePdfUnicodeText(input?: string | null): string {
  if (!input) return '';
  return String(input)
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .trim();
}

export function toHelveticaAsciiText(input?: string | null): string {
  if (!input) return '';
  return normalizePdfUnicodeText(input)
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function needsUnicodePdfFont(input?: string | null): boolean {
  const normalized = toHelveticaAsciiText(input);
  return /[^\x20-\x7E\n]/.test(normalized);
}

export function toPdfSafeText(input?: string | null): string {
  return toHelveticaAsciiText(input);
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function dedupeStrings(items: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = (item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Shortens overly long portfolio paragraphs cleanly for single-page resume readability,
 * preferring sentence boundaries before falling back to word boundaries.
 */
export function shortenDescription(input?: string | null, maxLength = 135): string {
  const clean = (input || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLength) {
    return clean;
  }

  // Try stopping cleanly at the first sentence end if it leaves a meaningful summary
  const minSentenceCut = Math.floor(maxLength * 0.45);
  const sentenceMatches = clean.slice(0, maxLength).match(/^.+?[.।\u0964](?=\s|$)/);
  if (sentenceMatches && sentenceMatches[0].length >= minSentenceCut) {
    return sentenceMatches[0].trim();
  }

  const sliced = clean.slice(0, Math.max(10, maxLength - 3));
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > minSentenceCut ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-–—]+$/, '').trim()}...`;
}

function cleanPortfolioTitle(input?: string | null): string {
  return (input || '').replace(/\s+\./g, '').replace(/\s+/g, ' ').trim();
}

export function resolvePortfolioPortrait(img?: string | null): string {
  if (!img || img.startsWith('/src/assets/')) {
    return HERO_DATA.avatarImage;
  }
  return img;
}

export function buildResumeDataFromSources(sources: {
  profile?: any;
  about?: any;
  skills?: any;
  experiences?: Experience[] | null;
  projects?: Project[] | null;
  certificates?: Certificate[] | null;
  achievements?: string[] | null;
  email?: string;
  location?: string;
  linkedinUrl?: string;
  linkedinHandle?: string;
  githubUrl?: string;
  githubHandle?: string;
  portfolioUrl?: string;
  source?: 'supabase' | 'local' | 'default';
  lastUpdated?: string;
}): ResumeData {
  const profile = sources.profile || {};
  const about = sources.about || {};
  const rawSkills = sources.skills || {};

  const name = (profile.name || HERO_DATA.name).trim();
  const role = (profile.role || HERO_DATA.role).trim();
  const statusTag = (profile.statusTag || HERO_DATA.statusTag).trim();
  const avatarImage = resolvePortfolioPortrait(profile.avatarImage);
  const fallbackAvatarImage = HERO_DATA.fallbackImage || HERO_DATA.avatarImage;

  const rawSummary = (
    about.journey ||
    profile.tagline ||
    about.byline ||
    HERO_DATA.tagline
  ).trim();
  const summary = shortenDescription(rawSummary, 195);

  const rawObjective = (about.careerObjective || ABOUT_DATA.careerObjective).trim();
  const careerObjective = summary.length >= 120 ? '' : shortenDescription(rawObjective, 130);

  const rawEdu = about.education || ABOUT_DATA.education;
  const education: Education = {
    institution: (rawEdu.institution || ABOUT_DATA.education.institution).trim(),
    degree: (rawEdu.degree || ABOUT_DATA.education.degree).trim(),
    cgpa: (rawEdu.cgpa || ABOUT_DATA.education.cgpa).trim(),
    period: (rawEdu.period || ABOUT_DATA.education.period).trim(),
    honors: Array.isArray(rawEdu.honors)
      ? rawEdu.honors.filter((h: unknown) => typeof h === 'string' && h.trim().length > 0)
      : ABOUT_DATA.education.honors,
    details: shortenDescription(rawEdu.details || ABOUT_DATA.education.details, 115),
  };

  const col1 = Array.isArray(rawSkills.column1) ? rawSkills.column1 : RESUME_SKILLS.column1;
  const col2 = Array.isArray(rawSkills.column2) ? rawSkills.column2 : RESUME_SKILLS.column2;
  const coreItems = dedupeStrings(col1);
  const devItems = dedupeStrings(col2);

  const skillGroups: ResumeSkillGroup[] = [];
  if (coreItems.length > 0) {
    skillGroups.push({ label: 'Core CS & Programming', items: coreItems });
  }
  if (devItems.length > 0) {
    skillGroups.push({ label: 'Development, Cloud & Tools', items: devItems });
  }
  const allSkills = dedupeStrings([...coreItems, ...devItems]);

  const rawExperiences = Array.isArray(sources.experiences)
    ? sources.experiences
    : EXPERIENCE_DATA;
  const experiences: Experience[] = rawExperiences.map((exp, i) => ({
    id: exp.id || `exp_${i}`,
    role: (exp.role || 'Role').trim(),
    company: (exp.company || 'Organization').trim(),
    location: (exp.location || '').trim(),
    period: (exp.period || '').trim(),
    description: shortenDescription(exp.description, 115),
    bullets: Array.isArray(exp.bullets)
      ? exp.bullets
          .map((b) => shortenDescription(String(b), 105))
          .filter(Boolean)
          .slice(0, 2)
      : [],
    skills: Array.isArray(exp.skills)
      ? exp.skills.map((s) => String(s).trim()).filter(Boolean)
      : [],
  }));

  const rawProjects = Array.isArray(sources.projects) ? sources.projects : PROJECTS_DATA;
  const projects: Project[] = rawProjects.map((p, i) => ({
    id: p.id || `proj_${i}`,
    title: cleanPortfolioTitle(p.title || 'Untitled Project'),
    category: (p.category || 'Development').trim(),
    description: shortenDescription(p.description, 130),
    longDescription: '',
    image: p.image || '',
    tags: Array.isArray(p.tags)
      ? p.tags
          .map((t) => String(t).trim())
          .filter(Boolean)
          .slice(0, 8)
      : [],
    link: p.link?.trim() || undefined,
    github: p.github?.trim() || undefined,
    metrics: Array.isArray(p.metrics) ? p.metrics : undefined,
  }));

  const rawCertificates = Array.isArray(sources.certificates)
    ? sources.certificates
    : CERTIFICATES_DATA;
  const certificates: Certificate[] = rawCertificates.map((c, i) => ({
    id: c.id || `cert_${i}`,
    title: cleanPortfolioTitle(c.title || 'Certification'),
    issuer: (c.issuer || '').trim(),
    date: (c.date || '').trim(),
    certId: (c.certId || '').trim(),
    image: c.image || '',
    verifyUrl: (c.verifyUrl || '').trim(),
  }));

  const customAchievements = Array.isArray(sources.achievements)
    ? sources.achievements
    : [];
  const compactSpecs = Array.isArray(about.specialization?.bullets) && about.specialization.bullets.length > 0
    ? [`Technical Focus: ${about.specialization.bullets.map((b: string) => b.trim()).filter(Boolean).join(' | ')}`]
    : [];

  const achievements = dedupeStrings([
    ...customAchievements,
    ...compactSpecs,
  ]);

  const linkedinUrl = (sources.linkedinUrl || DEFAULT_LINKEDIN_URL).trim();
  const linkedinHandle = (sources.linkedinHandle || DEFAULT_LINKEDIN_HANDLE).trim();
  const githubUrl = (sources.githubUrl || DEFAULT_GITHUB_URL).trim();
  const githubHandle = (sources.githubHandle || DEFAULT_GITHUB_HANDLE).trim();
  const portfolioUrl = (sources.portfolioUrl || CANONICAL_PORTFOLIO_URL).trim();

  return {
    name,
    role,
    statusTag,
    avatarImage,
    fallbackAvatarImage,
    summary,
    careerObjective,
    contact: {
      email: (sources.email || CANONICAL_EMAIL).trim(),
      location: (sources.location || DEFAULT_LOCATION).trim(),
      linkedinUrl,
      linkedinLabel: `linkedin.com/in/${linkedinHandle.replace(/^@/, '')}`,
      githubUrl,
      githubLabel: `github.com/${githubHandle.replace(/^@/, '')}`,
      portfolioUrl,
      portfolioLabel: portfolioUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
    },
    education,
    skillGroups,
    allSkills,
    experiences,
    projects,
    certificates,
    achievements,
    lastUpdated: sources.lastUpdated || new Date().toISOString(),
    source: sources.source || 'default',
  };
}

export function getCachedResumeData(): ResumeData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return buildResumeDataFromSources({ source: 'default' });
  }

  const profile = safeParseJson<any>(localStorage.getItem('portfolio_custom_profile'));
  const about = safeParseJson<any>(localStorage.getItem('portfolio_custom_about'));
  const skills = safeParseJson<any>(localStorage.getItem('portfolio_custom_skills'));
  const experiences = safeParseJson<Experience[]>(localStorage.getItem('portfolio_custom_experience'));
  const projects = safeParseJson<Project[]>(localStorage.getItem('portfolio_custom_projects'));
  const certificates = safeParseJson<Certificate[]>(localStorage.getItem('portfolio_custom_certificates'));
  const achievements = safeParseJson<string[]>(localStorage.getItem('portfolio_custom_achievements'));

  const hasLocal = Boolean(profile || about || skills || experiences || projects || certificates);

  return buildResumeDataFromSources({
    profile,
    about,
    skills,
    experiences,
    projects,
    certificates,
    achievements,
    location: localStorage.getItem('portfolio_location_name') || DEFAULT_LOCATION,
    linkedinUrl: localStorage.getItem('portfolio_linkedin_url') || DEFAULT_LINKEDIN_URL,
    linkedinHandle: localStorage.getItem('portfolio_linkedin_handle') || DEFAULT_LINKEDIN_HANDLE,
    githubUrl: localStorage.getItem('portfolio_github_url') || DEFAULT_GITHUB_URL,
    githubHandle: localStorage.getItem('portfolio_github_handle') || DEFAULT_GITHUB_HANDLE,
    source: hasLocal ? 'local' : 'default',
  });
}

export async function fetchFreshResumeData(): Promise<ResumeData> {
  const cached = getCachedResumeData();

  const [
    dbProfileRes,
    dbAboutRes,
    dbSkillsRes,
    dbExpRes,
    dbProjRes,
    dbCertRes,
    dbProjSettingRes,
    dbCertSettingRes,
    dbAchRes,
  ] = await Promise.allSettled([
    fetchPortfolioSetting<any>('portfolio_custom_profile'),
    fetchPortfolioSetting<any>('portfolio_custom_about'),
    fetchPortfolioSetting<any>('portfolio_custom_skills'),
    fetchPortfolioSetting<Experience[]>('portfolio_custom_experience'),
    fetchProjects(),
    fetchCertificates(),
    fetchPortfolioSetting<Project[]>('portfolio_custom_projects'),
    fetchPortfolioSetting<Certificate[]>('portfolio_custom_certificates'),
    fetchPortfolioSetting<string[]>('portfolio_custom_achievements'),
  ]);

  const dbProfile = dbProfileRes.status === 'fulfilled' ? dbProfileRes.value : null;
  const dbAbout = dbAboutRes.status === 'fulfilled' ? dbAboutRes.value : null;
  const dbSkills = dbSkillsRes.status === 'fulfilled' ? dbSkillsRes.value : null;
  const dbExp = dbExpRes.status === 'fulfilled' ? dbExpRes.value : null;
  const dbProj = dbProjRes.status === 'fulfilled' ? dbProjRes.value : null;
  const dbCert = dbCertRes.status === 'fulfilled' ? dbCertRes.value : null;
  const dbProjSetting = dbProjSettingRes.status === 'fulfilled' ? dbProjSettingRes.value : null;
  const dbCertSetting = dbCertSettingRes.status === 'fulfilled' ? dbCertSettingRes.value : null;
  const dbAch = dbAchRes.status === 'fulfilled' ? dbAchRes.value : null;

  const localProfile = safeParseJson<any>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_profile') : null
  );
  const localAbout = safeParseJson<any>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_about') : null
  );
  const localSkills = safeParseJson<any>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_skills') : null
  );
  const localExp = safeParseJson<Experience[]>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_experience') : null
  );
  const localProj = safeParseJson<Project[]>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_projects') : null
  );
  const localCert = safeParseJson<Certificate[]>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_certificates') : null
  );
  const localAch = safeParseJson<string[]>(
    typeof window !== 'undefined' ? localStorage.getItem('portfolio_custom_achievements') : null
  );

  if (typeof window !== 'undefined' && window.localStorage) {
    if (dbProfile) localStorage.setItem('portfolio_custom_profile', JSON.stringify(dbProfile));
    if (dbAbout) localStorage.setItem('portfolio_custom_about', JSON.stringify(dbAbout));
    if (dbSkills) localStorage.setItem('portfolio_custom_skills', JSON.stringify(dbSkills));
    if (Array.isArray(dbExp)) localStorage.setItem('portfolio_custom_experience', JSON.stringify(dbExp));
    if (Array.isArray(dbProjSetting)) localStorage.setItem('portfolio_custom_projects', JSON.stringify(dbProjSetting));
    else if (Array.isArray(dbProj)) localStorage.setItem('portfolio_custom_projects', JSON.stringify(dbProj));
    if (Array.isArray(dbCertSetting)) localStorage.setItem('portfolio_custom_certificates', JSON.stringify(dbCertSetting));
    else if (Array.isArray(dbCert)) localStorage.setItem('portfolio_custom_certificates', JSON.stringify(dbCert));
  }

  // Respect explicit empty arrays when owner deleted all custom entries
  const resolvedProjects = Array.isArray(dbProjSetting)
    ? dbProjSetting
    : Array.isArray(dbProj)
      ? dbProj
      : Array.isArray(localProj)
        ? localProj
        : PROJECTS_DATA;

  const resolvedCerts = Array.isArray(dbCertSetting)
    ? dbCertSetting
    : Array.isArray(dbCert)
      ? dbCert
      : Array.isArray(localCert)
        ? localCert
        : CERTIFICATES_DATA;

  const resolvedExp = Array.isArray(dbExp)
    ? dbExp
    : Array.isArray(localExp)
      ? localExp
      : EXPERIENCE_DATA;

  const usedSupabase = Boolean(
    dbProfile || dbAbout || dbSkills || dbExp || dbProj || dbCert || dbProjSetting || dbCertSetting
  );

  return buildResumeDataFromSources({
    profile: dbProfile || localProfile,
    about: dbAbout || localAbout,
    skills: dbSkills || localSkills,
    experiences: resolvedExp,
    projects: resolvedProjects,
    certificates: resolvedCerts,
    achievements: Array.isArray(dbAch) ? dbAch : localAch,
    location: cached.contact.location,
    linkedinUrl: cached.contact.linkedinUrl,
    linkedinHandle:
      (typeof window !== 'undefined' && localStorage.getItem('portfolio_linkedin_handle')) ||
      DEFAULT_LINKEDIN_HANDLE,
    githubUrl: cached.contact.githubUrl,
    githubHandle:
      (typeof window !== 'undefined' && localStorage.getItem('portfolio_github_handle')) ||
      DEFAULT_GITHUB_HANDLE,
    source: usedSupabase ? 'supabase' : cached.source,
    lastUpdated: new Date().toISOString(),
  });
}

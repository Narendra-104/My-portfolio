import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, Square, Sparkles, AlertCircle, RefreshCw, Pause, Play, Loader2 } from 'lucide-react';
import { fetchProjects, fetchCertificates, fetchPortfolioSetting } from '../../lib/db';
import { getApiUrl } from '../../lib/api';
import type { Project, Certificate } from '../../types';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: Date;
}

// ─── Static baseline (used when Supabase unavailable) ──────────
const STATIC_DATA = {
  about: {
    name: 'Narendra Gond',
    role: 'Aspiring Software Developer',
    tagline:
      'Engineering Student, JSPM University Pune (Wagholi) | Aspiring Software Developer | Python • DSA and Algorithms • C Language | Passionate about Problem Solving | Pune, Maharashtra, India.',
    summary:
      'Narendra Gond is a passionate B-Tech Computer Science Engineering student at JSPM University, Pune (Wagholi). He is an Aspiring Software Developer specialising in Python, Data Structures & Algorithms, Core C Language, Full-Stack Web Development, and AI/ML integration.',
    location: 'Wagholi, Pune, Maharashtra, India',
    careerObjective:
      'Seeking to leverage my background in Python programming, C systems execution, full-stack web applications, and competitive algorithmic problem solving to secure a challenging Software Developer role or Internship.',
    focusArea: 'Python, DSA & Algorithms, Full-Stack Web Development (React + Node.js), AI/ML Integration, Cloud Computing (AWS), Computer Vision.',
    developmentPhilosophy:
      'Clean, modular, and optimised code. Problem-first thinking: breaking complex challenges into structured algorithm-driven solutions.',
  },
  education: {
    degree: 'B-Tech in Computer Science Engineering (CSE)',
    university: 'JSPM University',
    campus: 'Wagholi, Pune, Maharashtra, India',
    period: '2024 — 2028 (Expected graduation: 2028)',
    cgpa: '8.60  (Average CGPA)',
    cgpaFirstYear: '8.65 ',
    cgpaSecondYear: '8.55   ',
    subjects: 'Data Structures, Analysis & Design of Algorithms, Object-Oriented Software Engineering, Web Engineering, and AI/ML foundations.',
  },
  skills: {
    core: ['Python Programming & OOP', 'Data Structures & Algorithms (DSA)', 'Core C Language', 'Problem Solving & Logic Building', 'Computer Vision & Face Recognition'],
    frontend: ['React', 'Vite', 'Tailwind CSS', 'HTML5', 'CSS3', 'TypeScript', 'JavaScript'],
    backend: ['Node.js', 'Express.js'],
    databases: ['Firebase', 'Supabase', 'MongoDB'],
    ai: ['Google Gemini API', 'OpenAI API', 'Scikit-Learn', 'NLTK', 'SpaCy', 'Generative AI', 'RAG Workflows', 'Prompt Engineering'],
    cloud: ['AWS (S3, EC2, Boto3)', 'Firebase Cloud Storage & Auth', 'Netlify', 'Vercel'],
  },
  experience: [
    {
      role: 'Project Director',
      company: 'Genxcode',
      period: 'January 2026 — April 2026 (Pune, India)',
      responsibilities: 'Led a team of student developers building Python utilities and algorithm runtimes, designed project roadmaps, drafted SRS documents, and conducted code reviews for C and Python.',
      skills: ['Python', 'C Language', 'DSA', 'SRS Drafting', 'System Design', 'Leadership'],
    },
    {
      role: 'AIML & AWS Cloud Intern',
      company: 'EduSkills Virtual Internship',
      period: 'June 2025 (Online)',
      responsibilities: 'Built supervised ML models using Scikit-Learn, configured AWS S3 storage buckets & EC2 virtual machines, and wrote Boto3 automation scripts.',
      skills: ['AWS S3', 'AWS EC2', 'Boto3', 'Python', 'Scikit-Learn', 'Machine Learning'],
    },
    {
      role: 'GenAI, ML & NLP Intern',
      company: 'EduSkills Virtual Internship',
      period: 'June 2026 (Online)',
      responsibilities: 'Developed NLP tokenisation pipelines using NLTK & SpaCy, explored pre-trained LLMs, and designed Retrieval-Augmented Generation (RAG) workflows.',
      skills: ['Generative AI', 'NLP', 'NLTK', 'SpaCy', 'RAG', 'LLMs', 'Prompt Engineering'],
    },
  ],
  contact: {
    email: 'narendragond014@gmail.com',
    location: 'Wagholi, Pune, Maharashtra, India',
    github: 'https://github.com/Narendra-104',
    githubUsername: 'Narendra-104',
    linkedin: 'https://linkedin.com/in/narendra-gond-83a050329',
    linkedinId: 'narendra-gond-83a050329',
    availability: 'Available for Internship 2026 — open to full-time roles & internships (Full-Stack Engineer, AI Engineer, Software Developer).',
    whyHire: 'Strong CS fundamentals (Python, DSA, C), 8.60 CGPA, leadership experience at Genxcode, hands-on AI/ML & AWS Cloud projects, certified skills, and immediate availability for Internship 2026.',
  },
};

// ─── Live Portfolio Context ────────────────────────────────────
interface LivePortfolioContext {
  projects: Project[];
  certificates: Certificate[];
  customAbout: any;
  customSkills: any;
  customExperience: any;
  customProfile: any;
  loaded: boolean;
}

// ─── Extract Fresh Live Data from Memory & LocalStorage ─────────
function getLatestLiveData(currentLive: LivePortfolioContext): LivePortfolioContext {
  let customAbout = currentLive.customAbout;
  let customSkills = currentLive.customSkills;
  let customExperience = currentLive.customExperience;
  let customProfile = currentLive.customProfile;
  let projects = currentLive.projects;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const sAbout = localStorage.getItem('portfolio_custom_about');
      if (sAbout) {
        const parsed = JSON.parse(sAbout);
        if (parsed && (parsed.education || parsed.journey || parsed.byline || parsed.careerObjective)) {
          customAbout = parsed;
        }
      }
      const sSkills = localStorage.getItem('portfolio_custom_skills');
      if (sSkills) {
        const parsed = JSON.parse(sSkills);
        if (parsed && (Array.isArray(parsed.column1) || Array.isArray(parsed.core))) {
          customSkills = parsed;
        }
      }
      const sExp = localStorage.getItem('portfolio_custom_experience');
      if (sExp) {
        const parsed = JSON.parse(sExp);
        if (Array.isArray(parsed) && parsed.length > 0) {
          customExperience = parsed;
        }
      }
      const sProf = localStorage.getItem('portfolio_custom_profile');
      if (sProf) {
        const parsed = JSON.parse(sProf);
        if (parsed && parsed.name) {
          customProfile = parsed;
        }
      }
      const sProj = localStorage.getItem('portfolio_custom_projects');
      if (sProj && projects.length === 0) {
        const parsed = JSON.parse(sProj);
        if (Array.isArray(parsed) && parsed.length > 0) {
          projects = parsed;
        }
      }
    } catch {
      // ignore JSON parse error
    }
  }

  return {
    ...currentLive,
    projects,
    customAbout,
    customSkills,
    customExperience,
    customProfile,
  };
}

// ─── Build full text context for AI answering ─────────────────
function buildContext(rawLive: LivePortfolioContext): string {
  const live = getLatestLiveData(rawLive);
  const A = STATIC_DATA.about;
  const E = STATIC_DATA.education;
  const C = STATIC_DATA.contact;
  const EX = STATIC_DATA.experience;
  const SK = STATIC_DATA.skills;

  const profile = live.customProfile || {};
  const customAbout = live.customAbout || {};
  const name = profile.name || customAbout.name || A.name;
  const role = profile.role || customAbout.role || A.role;
  const summary = customAbout.journey || customAbout.summary || profile.tagline || customAbout.byline || A.summary;
  const careerObjective = customAbout.careerObjective || A.careerObjective;
  const specTitle = customAbout.specialization?.title || '';
  const specBullets = customAbout.specialization?.bullets?.filter(Boolean).join(', ') || '';

  const edu = customAbout.education || E;
  const eduDegree = edu.degree || E.degree;
  const eduInstitution = edu.institution || edu.university || E.university;
  const eduPeriod = edu.period || E.period;
  const eduCgpa = edu.cgpa || E.cgpa;
  const eduDetails = edu.details || edu.subjects || E.subjects;
  const eduHonors = (edu.honors && edu.honors.length > 0) ? edu.honors.filter(Boolean).join(', ') : '';

  const customSkills = live.customSkills;
  const hasColSkills = customSkills && (customSkills.column1?.length || customSkills.column2?.length);
  const skillsCol1: string[] = hasColSkills && customSkills.column1?.length ? customSkills.column1 : SK.core;
  const skillsCol2: string[] = hasColSkills && customSkills.column2?.length ? customSkills.column2 : SK.frontend;

  const expData: typeof EX = (live.customExperience && live.customExperience.length > 0)
    ? live.customExperience
    : EX;

  const projectLines = live.projects.length > 0
    ? live.projects.map((p, i) =>
        `  ${i + 1}. "${p.title}" [${p.category}] — ${p.description}` +
        (p.tags?.length ? ` | Tags: ${p.tags.join(', ')}` : '') +
        (p.link ? ` | Live: ${p.link}` : '') +
        (p.github ? ` | GitHub: ${p.github}` : '') +
        (p.longDescription ? `\n     Details: ${p.longDescription}` : '')
      ).join('\n')
    : '  (No projects stored in database yet — using default showcase)';

  const certLines = live.certificates.length > 0
    ? live.certificates.map((c, i) =>
        `  ${i + 1}. "${c.title}" by ${c.issuer} (${c.date})` +
        (c.certId ? ` | Cert ID: ${c.certId}` : '') +
        (c.verifyUrl ? ` | Verify: ${c.verifyUrl}` : '')
      ).join('\n')
    : '  (No certificates stored in database yet)';

  const expLines = expData.map((ex: any, i: number) => {
    let line = `  ${i + 1}. ${ex.role} @ ${ex.company} (${ex.period})`;
    if (ex.location) line += ` [${ex.location}]`;
    const desc = ex.description || ex.responsibilities || (Array.isArray(ex.bullets) ? ex.bullets.join('; ') : '');
    if (desc) line += `\n     Overview: ${desc}`;
    if (ex.skills?.length) line += `\n     Skills: ${Array.isArray(ex.skills) ? ex.skills.join(', ') : ex.skills}`;
    return line;
  }).join('\n');

  return `
=== ${name.toUpperCase()} — LIVE PORTFOLIO DATA ===

[ABOUT / PROFILE]
Name: ${name}
Role: ${role}
Location: ${C.location}
Bio / Journey: ${summary}
Career Objective: ${careerObjective}
${specTitle ? `Specialization: ${specTitle} — ${specBullets}` : ''}

[EDUCATION & ACADEMICS]
Degree: ${eduDegree}
Institution / University: ${eduInstitution}
Period: ${eduPeriod}
CGPA / Marks: ${eduCgpa}
Details / Subjects: ${eduDetails}
${eduHonors ? `Honors / Achievements: ${eduHonors}` : ''}

[TECHNICAL SKILLS]
${hasColSkills ? `Core Programming & CS Foundations: ${skillsCol1.join(', ')}\nDevelopment & Tools: ${skillsCol2.join(', ')}` : `Core: ${SK.core.join(', ')}\nFrontend: ${SK.frontend.join(', ')}\nBackend: ${SK.backend.join(', ')}\nDatabases: ${SK.databases.join(', ')}\nAI/ML: ${SK.ai.join(', ')}\nCloud: ${SK.cloud.join(', ')}`}

[PROJECTS — LIVE FROM DATABASE]
${projectLines}

[CERTIFICATES — LIVE FROM DATABASE]
${certLines}

[EXPERIENCE & INTERNSHIPS — LIVE UPDATED]
${expLines}

[CONTACT]
Email: ${C.email}
Location: ${C.location}
GitHub: ${C.github} (@${C.githubUsername})
LinkedIn: ${C.linkedin} (ID: ${C.linkedinId})
Availability: ${C.availability}
Why Hire ${name}: ${C.whyHire}
`.trim();
}

// ─── Smart keyword-based local responder ──────────────────────
// ─── Language Detection Helper ─────────────────────────────────
function detectQueryLanguage(query: string, currentSelectedLang: string = 'en-US'): 'mr' | 'hi' | 'en' {
  const q = query.toLowerCase().trim();

  // Explicit Marathi request keywords
  if (
    q.includes('marathi') ||
    q.includes('मराठी') ||
    q.includes('marathit') ||
    q.includes('मराठीत') ||
    q.includes('marathi madhe') ||
    q.includes('मराठी मध्ये')
  ) {
    if (q.includes('hindi') || q.includes('हिंदी')) return 'hi';
    return 'mr';
  }

  // Explicit Hindi request keywords
  if (
    q.includes('hindi') ||
    q.includes('हिंदी') ||
    q.includes('hindit') ||
    q.includes('हिंदी में') ||
    q.includes('hindi me')
  ) {
    if (q.includes('marathi') || q.includes('मराठी')) return 'mr';
    return 'hi';
  }

  // Devanagari script vocabulary analysis
  if (/[\u0900-\u097F]/.test(query)) {
    const marathiWords = ['आहे', 'नाही', 'बद्दल', 'करा', 'माझे', 'कुठे', 'सांगा', 'नमस्कार', 'तुम्ही', 'प्रकल्प', 'प्रमाणपत्र', 'शिक्षण', 'कौशल्य', 'अनुभव', 'संपर्क', 'बोला', 'सांग', 'मराठी', 'हॅलो', 'काय', 'माहिती'];
    const hindiWords = ['है', 'हैं', 'नहीं', 'के बारे में', 'करें', 'मेरा', 'कहाँ', 'बताइए', 'नमस्ते', 'परियोजना', 'प्रमाणपत्र', 'शिक्षा', 'कौशल', 'अनुभव', 'संपर्क', 'बताओ', 'बोलो', 'हिंदी', 'क्या', 'जानकारी'];

    const hasMr = marathiWords.some(w => q.includes(w));
    const hasHi = hindiWords.some(w => q.includes(w));
    if (hasMr && !hasHi) return 'mr';
    if (hasHi && !hasMr) return 'hi';
    if (currentSelectedLang.startsWith('mr')) return 'mr';
    if (currentSelectedLang.startsWith('hi')) return 'hi';
    return 'mr';
  }

  if (currentSelectedLang === 'mr-IN') return 'mr';
  if (currentSelectedLang === 'hi-IN') return 'hi';

  return 'en';
}

// ─── Smart keyword-based local responder ──────────────────────
function generateLocalResponse(query: string, rawLive: LivePortfolioContext, selectedLang: string = 'en-US'): string {
  const live = getLatestLiveData(rawLive);
  const q = query.toLowerCase().trim();
  const lang = detectQueryLanguage(query, selectedLang);

  // Broad keyword checker — checks both raw query and normalized query
  const has = (...words: string[]) => words.some(w => q.includes(w));

  const profile = live.customProfile || {};
  const customAbout = live.customAbout || {};
  const name = profile.name || customAbout.name || STATIC_DATA.about.name;
  const role = profile.role || customAbout.role || STATIC_DATA.about.role;
  const location = STATIC_DATA.about.location;
  const summary = customAbout.journey || customAbout.summary || profile.tagline || customAbout.byline || STATIC_DATA.about.summary;
  const careerObjective = customAbout.careerObjective || STATIC_DATA.about.careerObjective;
  const specTitle = customAbout.specialization?.title || '';
  const specBullets = customAbout.specialization?.bullets?.filter(Boolean).join(', ') || '';

  const edu = customAbout.education || STATIC_DATA.education;
  const eduInstitution = edu.institution || edu.university || STATIC_DATA.education.university;
  const eduDegree = edu.degree || STATIC_DATA.education.degree;
  const eduCgpa = edu.cgpa || STATIC_DATA.education.cgpa;
  const eduPeriod = edu.period || STATIC_DATA.education.period;
  const eduDetails = edu.details || edu.subjects || STATIC_DATA.education.subjects;
  const eduHonors = (edu.honors && edu.honors.length > 0) ? edu.honors.filter(Boolean).join(', ') : '';

  const customSkills = live.customSkills;
  const hasColSkills = customSkills && (customSkills.column1?.length || customSkills.column2?.length);
  const skillsCol1: string[] = hasColSkills && customSkills.column1?.length ? customSkills.column1 : STATIC_DATA.skills.core;
  const skillsCol2: string[] = hasColSkills && customSkills.column2?.length ? customSkills.column2 : STATIC_DATA.skills.frontend;

  const expList: any[] = (live.customExperience && live.customExperience.length > 0)
    ? live.customExperience
    : STATIC_DATA.experience;
  const C = STATIC_DATA.contact;
  const SK = STATIC_DATA.skills;

  // ── GREETING ──
  if (has('greeting', 'hi ', 'hello', 'hey', 'namaste', 'नमस्ते', 'नमस्कार', 'हे', 'हॅलो', 'हैलो') || q === 'hi') {
    if (lang === 'mr') {
      return `👋 नमस्कार! मी ${name}चा AI पोर्टफोलिओ सहाय्यक आहे.\n\nमाझ्याकडे त्याच्या पोर्टफोलिओचा थेट अपडेटेड डेटा आहे — तुम्ही मला विचारू शकता:\n• 👨‍💻 परिचय आणि पार्श्वभूमी (About)\n• 🎓 शिक्षण आणि CGPA (Education)\n• 🛠️ कौशल्ये आणि तंत्रज्ञान (Skills)\n• 🚀 प्रकल्प (${live.projects.length} लाइव्ह Projects)\n• 🏆 प्रमाणपत्रे (Certificates)\n• 💼 अनुभव आणि इंटर्नशिप (Experience)\n• 📧 संपर्क आणि उपलब्धता (Contact)\n\nतुम्हाला ${name}बद्दल काय जाणून घ्यायचे आहे? 😊`;
    }
    if (lang === 'hi') {
      return `👋 नमस्ते! मैं ${name} का AI पोर्टफोलियो सहायक हूँ।\n\nमेरे पास उनके पोर्टफोलियो का लाइव अपडेटेड डेटा है — आप मुझसे पूछ सकते हैं:\n• 👨‍💻 परिचय और पृष्ठभूमि (About)\n• 🎓 शिक्षा और CGPA (Education)\n• 🛠️ कौशल और तकनीक (Skills)\n• 🚀 प्रोजेक्ट्स (${live.projects.length} लाइव Projects)\n• 🏆 प्रमाण पत्र (Certificates)\n• 💼 अनुभव और इंटर्नशिप (Experience)\n• 📧 संपर्क और उपलब्धता (Contact)\n\nआप ${name} के बारे में क्या जानना चाहते हैं? 😊`;
    }
    return `👋 Hello! I'm ${name}'s AI Portfolio Assistant.\n\nI have live updated data from his portfolio — you can ask me about:\n• 👨‍💻 About & Background\n• 🎓 Education & CGPA\n• 🛠️ Skills & Technologies\n• 🚀 Projects (${live.projects.length} live from DB)\n• 🏆 Certificates\n• 💼 Experience & Internships\n• 📧 Contact & Availability\n\nWhat would you like to know about ${name}? 😊`;
  }

  // ── ABOUT ──
  if (has(
    'who is', 'who are', 'about narendra', 'tell me about', 'about him', 'tell about narendra',
    'introduce', 'introduction', 'background', 'summary', 'bio', 'narendra gond', 'owner',
    'portfolio', 'portfoilio', 'portfilio', 'whose', 'narendra kaun',
    'कोण आहे', 'नरेंद्र बद्दल', 'बारे में', 'परिचय', 'नरेंद्र कोण', 'about'
  ) && !has('project', 'skill', 'certif', 'education', 'contact', 'experience')) {
    if (lang === 'mr') {
      return `👨‍💻 **${name}** — ${role}\n\n${summary}\n\n📍 स्थान: **${location}**\n🎯 करिअरचे ध्येय: ${careerObjective}${specTitle ? `\n\n💡 **विशेषीकरण (${specTitle}):** ${specBullets}` : ''}`;
    }
    if (lang === 'hi') {
      return `👨‍💻 **${name}** — ${role}\n\n${summary}\n\n📍 स्थान: **${location}**\n🎯 करियर का लक्ष्य: ${careerObjective}${specTitle ? `\n\n💡 **विशेषज्ञता (${specTitle}):** ${specBullets}` : ''}`;
    }
    return `👨‍💻 **${name}** — ${role}\n\n${summary}\n\n📍 Location: **${location}**\n🎯 Career Goal: ${careerObjective}${specTitle ? `\n\n💡 **Specialization (${specTitle}):** ${specBullets}` : ''}`;
  }

  // ── EDUCATION ──
  if (has(
    'education', 'college', 'university', 'degree', 'jspm', 'branch', 'engineering',
    'study', 'studies', 'course', 'sikshan', 'shikshan', 'शिक्षण', 'शिक्षा', 'कॉलेज',
    'विश्वविद्यालय', 'डिग्री', 'b-tech', 'btech', 'b.tech', 'cse'
  )) {
    if (lang === 'mr') {
      return `🎓 **शिक्षण (Education):**\n• पदवी: **${eduDegree}**\n📍 संस्था/विद्यापीठ: **${eduInstitution}**\n📅 कालावधी: ${eduPeriod}\n📊 CGPA: **${eduCgpa}**\n📚 विषय/तपशील: ${eduDetails}${eduHonors ? `\n🏅 सन्मान/उपलब्धी: ${eduHonors}` : ''}`;
    }
    if (lang === 'hi') {
      return `🎓 **शिक्षा (Education):**\n• डिग्री: **${eduDegree}**\n📍 संस्थान/विश्वविद्यालय: **${eduInstitution}**\n📅 अवधि: ${eduPeriod}\n📊 CGPA: **${eduCgpa}**\n📚 विषय/विवरण: ${eduDetails}${eduHonors ? `\n🏅 उपलब्धियां: ${eduHonors}` : ''}`;
    }
    return `🎓 **Education:**\n• Degree: **${eduDegree}**\n📍 Institution: **${eduInstitution}**\n📅 Period: ${eduPeriod}\n📊 CGPA: **${eduCgpa}**\n📚 Details/Subjects: ${eduDetails}${eduHonors ? `\n🏅 Honors/Achievements: ${eduHonors}` : ''}`;
  }

  if (has('location', 'where', 'city', 'address', 'pune', 'कुठे', 'कहाँ')) {
    if (lang === 'mr') {
      return `📍 ${name} **${location}** मध्ये राहतो. तो नवीन संधींसाठी उत्सुक असून रिमोट आणि हायब्रिड रोलसाठी उपलब्ध आहे.`;
    }
    if (lang === 'hi') {
      return `📍 ${name} **${location}** में स्थित हैं। वे नए अवसरों की तलाश में हैं और रिमोट/हाइब्रिड भूमिकाओं के लिए उपलब्ध हैं।`;
    }
    return `📍 ${name} is based in **${location}**. He is actively looking for opportunities and is open to remote/hybrid roles as well.`;
  }

  // ── CGPA & GRADES ──
  if (has('cgpa', 'marks', 'grade', 'score', 'percentage', 'first year', '1st year', 'second year', '2nd year', 'गुण', 'अंक')) {
    if (lang === 'mr') {
      return `📊 **शैक्षणिक कामगिरी (CGPA):**\n• सरासरी CGPA: **${eduCgpa}**\n• पदवी आणि संस्था: **${eduDegree}** @ **${eduInstitution}**\n• कालावधी: ${eduPeriod}`;
    }
    if (lang === 'hi') {
      return `📊 **शैक्षणिक प्रदर्शन (CGPA):**\n• औसत CGPA: **${eduCgpa}**\n• डिग्री और संस्थान: **${eduDegree}** @ **${eduInstitution}**\n• अवधि: ${eduPeriod}`;
    }
    return `📊 **Academic Performance (CGPA):**\n• CGPA: **${eduCgpa}**\n• Degree & Institution: **${eduDegree}** @ **${eduInstitution}**\n• Period: ${eduPeriod}`;
  }

  // ── SKILLS ──
  if (has(
    'skill', 'skills', 'technology', 'tech stack', 'tech', 'what can', 'what know',
    'tools', 'python', 'react', 'dsa', 'aws', 'node', 'javascript', 'typescript',
    'machine learning', 'artificial', 'frontend', 'backend', 'database',
    'कौशल्य', 'कौशल', 'स्किल', 'तंत्रज्ञान', 'कौशल्ये'
  )) {
    if (hasColSkills) {
      if (lang === 'mr') {
        return `🛠️ **${name}ची अद्ययावत तांत्रिक कौशल्ये (Tech Stack):**\n\n• **मुख्य आणि CS फाउंडेशन:** ${skillsCol1.join(', ')}\n• **डेव्हलपमेंट आणि टूल्स:** ${skillsCol2.join(', ')}`;
      }
      if (lang === 'hi') {
        return `🛠️ **${name} का नवीनतम तकनीकी कौशल (Tech Stack):**\n\n• **मुख्य और CS फाउंडेशन:** ${skillsCol1.join(', ')}\n• **डेवलपमेंट और टूल्स:** ${skillsCol2.join(', ')}`;
      }
      return `🛠️ **${name}'s Updated Tech Stack:**\n\n• **Core Programming & CS Foundations:** ${skillsCol1.join(', ')}\n• **Development & Tools:** ${skillsCol2.join(', ')}`;
    }

    if (lang === 'mr') {
      return `🛠️ **${name}ची संपूर्ण तांत्रिक कौशल्ये (Tech Stack):**\n\n• **मुख्य (Core):** ${SK.core.join(', ')}\n• **फ्रंटएंड (Frontend):** ${SK.frontend.join(', ')}\n• **बॅकएंड (Backend):** ${SK.backend.join(', ')}\n• **डेटाबेस (Databases):** ${SK.databases.join(', ')}\n• **AI/ML:** ${SK.ai.join(', ')}\n• **क्लाउड (Cloud):** ${SK.cloud.join(', ')}`;
    }
    if (lang === 'hi') {
      return `🛠️ **${name} का पूरा तकनीकी कौशल (Tech Stack):**\n\n• **मुख्य (Core):** ${SK.core.join(', ')}\n• **फ्रंटएंड (Frontend):** ${SK.frontend.join(', ')}\n• **बैकएंड (Backend):** ${SK.backend.join(', ')}\n• **डेटाबेस (Databases):** ${SK.databases.join(', ')}\n• **AI/ML:** ${SK.ai.join(', ')}\n• **क्लाउड (Cloud):** ${SK.cloud.join(', ')}`;
    }
    return `🛠️ **${name}'s Full Tech Stack:**\n\n• **Core:** ${SK.core.join(', ')}\n• **Frontend:** ${SK.frontend.join(', ')}\n• **Backend:** ${SK.backend.join(', ')}\n• **Databases:** ${SK.databases.join(', ')}\n• **AI/ML:** ${SK.ai.join(', ')}\n• **Cloud:** ${SK.cloud.join(', ')}`;
  }

  // ── PROJECTS ──
  if (has(
    'project', 'projects', 'projets', 'prakalp', 'prakel', 'proje', 'work made',
    'what build', 'what built', 'what made', 'portfolio project', 'built what',
    'anout project', 'about project', 'tell project', 'show project',
    'प्रोजेक्ट', 'प्रकल्प', 'बनाए', 'प्रकल्पे', 'परियोजना'
  )) {
    if (live.projects.length > 0) {
      const list = live.projects.map((p, i) =>
        `${i + 1}. **${p.title}** [${p.category}]\n   ${p.description}${p.tags?.length ? `\n   🛠️ Tech: ${p.tags.join(', ')}` : ''}${p.link ? `\n   🔗 Live: ${p.link}` : ''}${p.github ? `\n   💻 GitHub: ${p.github}` : ''}`
      ).join('\n\n');
      if (lang === 'mr') {
        return `🚀 **${name}चे प्रकल्प** (${live.projects.length} लाइव्ह डेटा):\n\n${list}\n\nकोणत्याही प्रकल्पाबद्दल अधिक सविस्तर माहितीसाठी विचारू शकता!`;
      }
      if (lang === 'hi') {
        return `🚀 **${name} के प्रोजेक्ट्स** (${live.projects.length} लाइव डेटा):\n\n${list}\n\nकिसी भी प्रोजेक्ट के बारे में विस्तार से जानने के लिए पूछें!`;
      }
      return `🚀 **${name}'s Projects** (${live.projects.length} live from database):\n\n${list}\n\nAsk me about any project for more details!`;
    } else {
      const staticProjects = [
        { title: 'VisionTrack', category: 'Computer Vision / AI', description: 'A real-time face recognition and attendance tracking system built using OpenCV, Python, and Firebase. Automates attendance logging with live camera feed.', tech: 'Python, OpenCV, Firebase, Face Recognition' },
        { title: 'Local Skill Exchange Platform', category: 'Full-Stack Web / AI', description: 'A peer-to-peer learning platform with AI matching algorithms and a credit-based escrow economy.', tech: 'React, Node.js, AI Matching, Credit Escrow' },
        { title: 'Placement Portal System', category: 'Enterprise Web / Automation', description: 'Automated campus recruitment portal featuring resume scraping and candidate skill matching.', tech: 'React, Node.js, Supabase, Web Scraper API' }
      ];
      const list = staticProjects.map((p, i) => `${i + 1}. **${p.title}** [${p.category}]\n   ${p.description}\n   🛠️ Tech: ${p.tech}`).join('\n\n');
      if (lang === 'mr') {
        return `🚀 **${name}चे प्रमुख प्रकल्प:**\n\n${list}\n\nकोणत्याही प्रकल्पाबद्दल अधिक माहितीसाठी विचारा!`;
      }
      if (lang === 'hi') {
        return `🚀 **${name} के प्रमुख प्रोजेक्ट्स:**\n\n${list}\n\nकिसी भी प्रोजेक्ट के बारे में अधिक जानकारी के लिए पूछें!`;
      }
      return `🚀 **${name}'s Key Projects:**\n\n${list}\n\nAsk me about any project for more details!`;
    }
  }

  // Dynamic individual project search from live DB
  for (const project of live.projects) {
    const titleWords = project.title.toLowerCase().split(/\s+/);
    const tagWords = (project.tags || []).map(t => t.toLowerCase());
    const allWords = [...titleWords, ...tagWords];
    if (allWords.some(w => w.length > 3 && q.includes(w)) || q.includes(project.title.toLowerCase())) {
      return `🚀 **${project.title}**\n📂 Category: ${project.category}\n\n${project.description}${project.longDescription ? `\n\n${project.longDescription}` : ''}${project.tags?.length ? `\n\n🏷️ Tags: ${project.tags.join(', ')}` : ''}${project.link ? `\n🔗 Live Demo: ${project.link}` : ''}${project.github ? `\n💻 GitHub: ${project.github}` : ''}`;
    }
  }

  // ── CERTIFICATES ──
  if (has(
    'certificate', 'certification', 'certified', 'cert', 'award', 'achievement',
    'certif', 'credentials', 'tell about cert', 'show cert',
    'सर्टिफिकेट', 'प्रमाणपत्र', 'प्रमाणपत्रे', 'सर्टिफ़िकेट'
  )) {
    if (live.certificates.length > 0) {
      const certList = live.certificates.map((c, i) =>
        `${i + 1}. **${c.title}**\n   📋 Issued by: ${c.issuer} | 📅 ${c.date}${c.certId ? `\n   🔑 Cert ID: ${c.certId}` : ''}${c.verifyUrl ? `\n   ✅ Verify: ${c.verifyUrl}` : ''}`
      ).join('\n\n');

      if (lang === 'mr') {
        return `🏆 **${name}ची प्रमाणपत्रे** (${live.certificates.length} डेटाबेस मधून लाइव्ह):\n\n${certList}`;
      }
      if (lang === 'hi') {
        return `🏆 **${name} के प्रमाण पत्र** (${live.certificates.length} डेटाबेस से लाइव):\n\n${certList}`;
      }
      return `🏆 **${name}'s Certificates** (${live.certificates.length} from live database):\n\n${certList}`;
    } else {
      const staticCerts = [
        { title: 'AIML Virtual Internship Certificate', issuer: 'EduSkills Foundation (AICTE-Supported)', date: 'June 2025', detail: 'Supervised ML, Scikit-Learn, AWS S3 & EC2, Boto3 automation' },
        { title: 'GenAI, ML & NLP Internship Certificate', issuer: 'EduSkills Foundation (AICTE-Supported)', date: 'June 2026', detail: 'Generative AI, NLTK, SpaCy, RAG Workflows, LLMs' },
      ];
      const staticList = staticCerts.map((c, i) => `${i + 1}. **${c.title}**\n   📋 Issued by: ${c.issuer} | 📅 ${c.date}\n   📝 Topics: ${c.detail}`).join('\n\n');
      if (lang === 'mr') {
        return `🏆 **${name}ची प्रमाणपत्रे:**\n\n${staticList}`;
      }
      if (lang === 'hi') {
        return `🏆 **${name} के प्रमाण पत्र:**\n\n${staticList}`;
      }
      return `🏆 **${name}'s Certificates:**\n\n${staticList}`;
    }
  }

  // ── EXPERIENCE ──
  if (has(
    'experience', 'internship', 'intern', 'work', 'job', 'company', 'genxcode',
    'eduskills', 'career', 'professional', 'role', 'position', 'worked',
    'अनुभव', 'इंटर्नशिप', 'काम', 'कंपनी'
  )) {
    const formatExpList = (l: 'mr' | 'hi' | 'en') => {
      return expList.map((ex: any, i: number) => {
        const r = ex.role || 'Role';
        const comp = ex.company || 'Company';
        const per = ex.period ? ` (${ex.period})` : '';
        const loc = ex.location ? ` | 📍 ${ex.location}` : '';
        const desc = ex.description || ex.responsibilities || (Array.isArray(ex.bullets) ? ex.bullets.join('. ') : '');
        const sk = ex.skills?.length ? (Array.isArray(ex.skills) ? ex.skills.join(', ') : ex.skills) : '';
        let card = `${i + 1}. **${r}** @ ${comp}${per}${loc}`;
        if (desc) card += `\n   📝 ${desc}`;
        if (sk) {
          const skLabel = l === 'mr' ? '🛠️ कौशल्ये' : l === 'hi' ? '🛠️ स्किल्स' : '🛠️ Skills';
          card += `\n   ${skLabel}: ${sk}`;
        }
        return card;
      }).join('\n\n');
    };

    if (lang === 'mr') {
      return `💼 **${name}चा अनुभव (Live Experience):**\n\n${formatExpList('mr')}\n\nकोणत्याही भूमिकेबद्दल अधिक माहितीसाठी विचारू शकता!`;
    }
    if (lang === 'hi') {
      return `💼 **${name} का अनुभव (Live Experience):**\n\n${formatExpList('hi')}\n\nकिसी भी पद या कंपनी के बारे में विस्तार से पूछ सकते हैं!`;
    }
    return `💼 **${name}'s Experience & Internships (Live Experience):**\n\n${formatExpList('en')}\n\nAsk me about any specific role for full details!`;
  }

  // ── LANGUAGE SWITCH ──
  if (has('speak in english', 'reply in english', 'answer in english', 'english me', 'english mein')) {
    return `👋 Sure! I'll respond in English now.\n\n**What would you like to know about ${name}?**\n\n• 👨‍💻 **About** — background, bio, philosophy\n• 🎓 **Education** — ${eduInstitution}, CGPA, degree\n• 🛠️ **Skills** — ${hasColSkills ? skillsCol1.slice(0, 4).join(', ') : 'Python, React, AWS, AI/ML'}\n• 🚀 **Projects** — ${live.projects.length > 0 ? `${live.projects.length} live from DB` : 'VisionTrack, Skill Exchange'}\n• 🏆 **Certificates** — ${live.certificates.length > 0 ? `${live.certificates.length} certifications` : 'AI/ML & AWS Cloud'}\n• 💼 **Experience** — ${expList.length} professional experiences\n• 📧 **Contact** — email, GitHub, LinkedIn\n\nJust ask naturally! 😊`;
  }

  // ── CONTACT ──
  if (has('contact', 'reach', 'message', 'email', 'mail', 'github', 'linkedin', 'connect', 'संपर्क', 'ईमेल', 'गिटहब')) {
    if (lang === 'mr') {
      return `📬 **${name}शी संपर्क साधा:**\n\n📧 ईमेल: **${C.email}**\n💻 GitHub: **${C.github}** (@${C.githubUsername})\n🔗 LinkedIn: **${C.linkedin}**\n📍 स्थान: ${location}\n\nपोर्टफोलिओवरील संपर्क फॉर्म (Contact Form) वापरून थेट संदेश पाठवा!`;
    }
    if (lang === 'hi') {
      return `📬 **${name} से संपर्क करें:**\n\n📧 ईमेल: **${C.email}**\n💻 GitHub: **${C.github}** (@${C.githubUsername})\n🔗 LinkedIn: **${C.linkedin}**\n📍 स्थान: ${location}\n\nपोर्टफोलियो के संपर्क फॉर्म (Contact Form) का उपयोग करके सीधे संदेश भेजें!`;
    }
    return `📬 **Contact ${name}:**\n\n📧 Email: ${C.email}\n💻 GitHub: ${C.github}\n🔗 LinkedIn: ${C.linkedin}\n📍 Location: ${location}\n\nOr use the **Contact Form** directly on this portfolio!`;
  }

  // ── DEFAULT FRIENDLY FALLBACK ──
  if (lang === 'mr') {
    return `🤔 मला पूर्णपणे समजले नाही — पण मी मदतीसाठी तयार आहे!\n\n**तुम्हाला ${name}बद्दल काय जाणून घ्यायचे आहे?**\n\n• 👨‍💻 **परिचय** — पार्श्वभूमी आणि करिअर ध्येय\n• 🎓 **शिक्षण** — ${eduInstitution} आणि CGPA (${eduCgpa})\n• 🛠️ **कौशल्ये** — ${hasColSkills ? skillsCol1.slice(0, 3).join(', ') : 'Python, React, AWS'}\n• 🚀 **प्रकल्प** — ${live.projects.length > 0 ? `${live.projects.length} लाइव्ह प्रोजेक्ट्स` : 'VisionTrack'}\n• 🏆 **प्रमाणपत्रे** — AI/ML आणि AWS क्लाउड\n• 💼 **अनुभव** — ${expList.length} अद्ययावत भूमिका\n• 📧 **संपर्क** — ईमेल आणि सोशल मीडिया\n\nतुम्ही मराठी, हिंदी किंवा इंग्रजीत सहजपणे विचारू शकता! 😊`;
  }
  if (lang === 'hi') {
    return `🤔 मैं पूरी तरह से समझ नहीं पाया — लेकिन मैं मदद के लिए तैयार हूँ!\n\n**आप ${name} के बारे में क्या जानना चाहते हैं?**\n\n• 👨‍💻 **परिचय** — पृष्ठभूमि और करियर लक्ष्य\n• 🎓 **शिक्षा** — ${eduInstitution} और CGPA (${eduCgpa})\n• 🛠️ **कौशल** — ${hasColSkills ? skillsCol1.slice(0, 3).join(', ') : 'Python, React, AWS'}\n• 🚀 **प्रोजेक्ट्स** — ${live.projects.length > 0 ? `${live.projects.length} लाइव प्रोजेक्ट्स` : 'VisionTrack'}\n• 🏆 **प्रमाण पत्र** — AI/ML और AWS क्लाउड\n• 💼 **अनुभव** — ${expList.length} अपडेटेड भूमिकाएं\n• 📧 **संपर्क** — ईमेल और सोशल मीडिया\n\nआप हिंदी, मराठी या अंग्रेजी में आसानी से पूछ सकते हैं! 😊`;
  }
  return `🤔 I didn't quite catch that — but I'm here to help!\n\n**What would you like to know about ${name}?**\n\n• 👨‍💻 **About** — background, bio, philosophy\n• 🎓 **Education** — ${eduInstitution}, CGPA (${eduCgpa})\n• 🛠️ **Skills** — ${hasColSkills ? skillsCol1.slice(0, 4).join(', ') : 'Python, React, AWS, AI/ML'}\n• 🚀 **Projects** — ${live.projects.length > 0 ? `${live.projects.length} live projects` : 'VisionTrack, Skill Exchange...'}\n• 🏆 **Certificates** — certifications and achievements\n• 💼 **Experience** — ${expList.length} updated experiences\n• 📧 **Contact** — email, GitHub, LinkedIn\n\nJust ask naturally — I understand English, हिंदी, and मराठी! 😊`;
}

// ─── Main Component ────────────────────────────────────────────
export default function PortfolioChat() {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedLang, setSelectedLang] = useState<'mr-IN' | 'hi-IN' | 'en-US'>('en-US');
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<'idle' | 'loading' | 'speaking' | 'paused'>('idle');
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const [liveData, setLiveData] = useState<LivePortfolioContext>({
    projects: [],
    certificates: [],
    customAbout: null,
    customSkills: null,
    customExperience: null,
    customProfile: null,
    loaded: false,
  });

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      sender: 'ai',
      text: `👋 Hi! I'm Narendra's AI Portfolio Assistant.\n\nYou can ask me about his skills, projects, certificates, experience, education, and more — in English, हिंदी, or मराठी!`,
      timestamp: new Date(),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speechGenerationRef = useRef<number>(0);

  // ── Fetch all live portfolio data ──
  const loadAllData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      let cachedAbout: any = null;
      let cachedSkills: any = null;
      let cachedExp: any = null;
      let cachedProfile: any = null;
      let cachedProjects: any = null;

      try {
        const sAbout = localStorage.getItem('portfolio_custom_about');
        if (sAbout) cachedAbout = JSON.parse(sAbout);
        const sSkills = localStorage.getItem('portfolio_custom_skills');
        if (sSkills) cachedSkills = JSON.parse(sSkills);
        const sExp = localStorage.getItem('portfolio_custom_experience');
        if (sExp) cachedExp = JSON.parse(sExp);
        const sProf = localStorage.getItem('portfolio_custom_profile');
        if (sProf) cachedProfile = JSON.parse(sProf);
        const sProj = localStorage.getItem('portfolio_custom_projects');
        if (sProj) cachedProjects = JSON.parse(sProj);
      } catch (e) {}

      const [projects, certificates, customAbout, customSkills, customExperience, customProfile] =
        await Promise.allSettled([
          fetchProjects(),
          fetchCertificates(),
          fetchPortfolioSetting<any>('portfolio_custom_about'),
          fetchPortfolioSetting<any>('portfolio_custom_skills'),
          fetchPortfolioSetting<any>('portfolio_custom_experience'),
          fetchPortfolioSetting<any>('portfolio_custom_profile'),
        ]);

      const dbProjects = projects.status === 'fulfilled' && projects.value ? projects.value : [];
      const dbAbout = customAbout.status === 'fulfilled' && customAbout.value ? customAbout.value : null;
      const dbSkills = customSkills.status === 'fulfilled' && customSkills.value ? customSkills.value : null;
      const dbExp = customExperience.status === 'fulfilled' && customExperience.value ? customExperience.value : null;
      const dbProf = customProfile.status === 'fulfilled' && customProfile.value ? customProfile.value : null;

      const finalAbout = dbAbout || cachedAbout;
      const finalSkills = dbSkills || cachedSkills;
      const finalExp = (dbExp && Array.isArray(dbExp) && dbExp.length > 0) ? dbExp : (cachedExp || null);
      const finalProf = dbProf || cachedProfile;
      const finalProjects = dbProjects.length > 0 ? dbProjects : (cachedProjects || []);

      if (dbAbout) localStorage.setItem('portfolio_custom_about', JSON.stringify(dbAbout));
      if (dbSkills) localStorage.setItem('portfolio_custom_skills', JSON.stringify(dbSkills));
      if (dbExp) localStorage.setItem('portfolio_custom_experience', JSON.stringify(dbExp));
      if (dbProf) localStorage.setItem('portfolio_custom_profile', JSON.stringify(dbProf));

      const newData: LivePortfolioContext = {
        projects: finalProjects,
        certificates: certificates.status === 'fulfilled' && certificates.value ? certificates.value : [],
        customAbout: finalAbout,
        customSkills: finalSkills,
        customExperience: finalExp,
        customProfile: finalProf,
        loaded: true,
      };

      setLiveData(newData);
    } catch (err) {
      setLiveData(prev => ({ ...prev, loaded: true }));
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();

    const handleDataUpdate = () => {
      loadAllData();
    };

    window.addEventListener('storage', handleDataUpdate);
    window.addEventListener('portfolio_profile_updated', handleDataUpdate);
    window.addEventListener('portfolio_experiences_updated', handleDataUpdate);
    window.addEventListener('portfolio_about_updated', handleDataUpdate);
    window.addEventListener('portfolio_skills_updated', handleDataUpdate);
    window.addEventListener('portfolio_projects_updated', handleDataUpdate);

    return () => {
      window.removeEventListener('storage', handleDataUpdate);
      window.removeEventListener('portfolio_profile_updated', handleDataUpdate);
      window.removeEventListener('portfolio_experiences_updated', handleDataUpdate);
      window.removeEventListener('portfolio_about_updated', handleDataUpdate);
      window.removeEventListener('portfolio_skills_updated', handleDataUpdate);
      window.removeEventListener('portfolio_projects_updated', handleDataUpdate);
    };
  }, [loadAllData]);

  const refreshData = async () => {
    setIsLoadingData(true);
    try {
      await loadAllData();
      addAIMessage(`🔄 Portfolio data refreshed successfully!\n• 🚀 Live Projects: ${liveData.projects.length}\n• 🏆 Certificates: ${liveData.certificates.length}\n• 👨‍💻 All profile, skills, education, and experience data synchronized.`);
    } catch (e) {
      addAIMessage('⚠️ Refresh failed — still using cached data.');
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const updateVoices = () => setVoices(window.speechSynthesis.getVoices());
    updateVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const revokeCurrentAudioUrl = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  const stopSpeaking = () => {
    speechGenerationRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onplay = null;
      audioRef.current.onpause = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    revokeCurrentAudioUrl();
    setSpeechStatus('idle');
  };

  const togglePauseResumeSpeech = async () => {
    if (audioRef.current) {
      if (audioRef.current.paused) {
        try {
          await audioRef.current.play();
          setSpeechStatus('speaking');
        } catch {
          setTtsNotice('Unable to resume audio playback.');
        }
      } else {
        audioRef.current.pause();
        setSpeechStatus('paused');
      }
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setSpeechStatus('speaking');
      } else if (window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
        setSpeechStatus('paused');
      }
    }
  };

  useEffect(() => {
    const hasSpeechSupport =
      typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

    if (!hasSpeechSupport) { setIsSpeechSupported(false); return; }

    try {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const speech = new SR();
      speech.continuous = false;
      speech.interimResults = true;
      speech.onresult = (event: any) => {
        const transcript = Array.from(event.results).map((r: any) => r[0].transcript).join('');
        setInput(transcript);
        setMicError(null);
        if (event.results[0].isFinal) handleSend(transcript);
      };
      speech.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'no-speech') return;
        if (event.error === 'not-allowed') setMicError('Microphone blocked. Check browser permissions.');
        else setMicError(`Mic error: ${event.error}`);
      };
      speech.onend = () => setIsListening(false);
      recognitionRef.current = speech;
    } catch { setIsSpeechSupported(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { return () => stopSpeaking(); }, []);

  const addAIMessage = (text: string) => {
    setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text, timestamp: new Date() }]);
  };

  const playBackendTts = async (cleanText: string, langCode: 'mr' | 'hi' | 'en', generation: number) => {
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setSpeechStatus('loading');
    setTtsNotice(null);

    try {
      const res = await fetch(getApiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, lang: langCode }),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (generation === speechGenerationRef.current) {
          setSpeechStatus('idle');
          setTtsNotice('Voice audio is temporarily unavailable.');
        }
        return;
      }

      const blob = await res.blob();
      if (!blob || blob.size === 0 || generation !== speechGenerationRef.current) {
        if (generation === speechGenerationRef.current) setSpeechStatus('idle');
        return;
      }

      revokeCurrentAudioUrl();
      const objectUrl = URL.createObjectURL(blob);
      audioUrlRef.current = objectUrl;

      const audio = new Audio(objectUrl);
      audioRef.current = audio;

      const cleanup = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        if (audioUrlRef.current === objectUrl) {
          revokeCurrentAudioUrl();
        }
        if (generation === speechGenerationRef.current) {
          setSpeechStatus('idle');
        }
      };

      audio.onplay = () => {
        if (generation === speechGenerationRef.current) setSpeechStatus('speaking');
      };
      audio.onpause = () => {
        if (generation === speechGenerationRef.current && !audio.ended) setSpeechStatus('paused');
      };
      audio.onended = cleanup;
      audio.onerror = () => {
        cleanup();
        setTtsNotice('Audio playback error. Use Listen on any reply to retry.');
      };

      await audio.play();
    } catch (err: any) {
      revokeCurrentAudioUrl();
      if (generation === speechGenerationRef.current) {
        setSpeechStatus('idle');
        if (err?.name !== 'AbortError') {
          setTtsNotice('Tap Listen on a reply if browser autoplay blocked audio.');
        }
      }
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const speakResponse = (text: string, activeLangCode?: string, forceSpeak: boolean = false) => {
    if (isMuted && !forceSpeak) return;
    stopSpeaking();
    setTtsNotice(null);
    const generation = speechGenerationRef.current;

    const clean = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_#`•📌💻💼🎓👋📫🚀🏆☁️🧮👁️🔄✅ℹ️⚠️🤔😊🐍🎨⚙️💡🎯🌱📊📬📧🔗🏢]/g, '').trim();
    if (!clean) return;

    const isDevanagari = /[\u0900-\u097F]/.test(clean);
    const marathiKeywords = ['आहे', 'नाही', 'बद्दल', 'करा', 'माझे', 'कुठे', 'सांगा', 'नमस्कार', 'हॅलो', 'तुम्ही', 'प्रकल्प', 'प्रमाणपत्र', 'शिक्षण', 'कौशल्य', 'अनुभव', 'संपर्क', 'माहिती'];
    const hindiKeywords = ['है', 'हैं', 'नहीं', 'के बारे में', 'करें', 'मेरा', 'कहाँ', 'बताइए', 'नमस्ते', 'हैलो', 'परियोजना', 'प्रमाणपत्र', 'शिक्षा', 'कौशल', 'अनुभव', 'संपर्क', 'जानकारी'];

    let langCode: 'mr' | 'hi' | 'en' = 'en';
    if (isDevanagari) {
      if (marathiKeywords.some(w => clean.includes(w)) || activeLangCode === 'mr-IN' || selectedLang === 'mr-IN') {
        langCode = 'mr';
      } else if (hindiKeywords.some(w => clean.includes(w)) || activeLangCode === 'hi-IN' || selectedLang === 'hi-IN') {
        langCode = 'hi';
      } else {
        langCode = (activeLangCode || selectedLang).startsWith('mr') ? 'mr' : 'hi';
      }
    } else if ((activeLangCode || selectedLang) === 'mr-IN') {
      langCode = 'mr';
    } else if ((activeLangCode || selectedLang) === 'hi-IN') {
      langCode = 'hi';
    }

    const targetLang = langCode === 'mr' ? 'mr-IN' : langCode === 'hi' ? 'hi-IN' : 'en-US';
    const hasSpeechSynthesis = typeof window !== 'undefined' && 'speechSynthesis' in window;

    let matchedVoice: SpeechSynthesisVoice | undefined;
    if (hasSpeechSynthesis) {
      const vs = window.speechSynthesis.getVoices().length > 0
        ? window.speechSynthesis.getVoices()
        : voices;

      // Strict language matching: never speak Marathi or Hindi using an English voice
      if (langCode === 'mr') {
        matchedVoice = vs.find(v => {
          const l = v.lang.toLowerCase();
          return l === 'mr' || l.startsWith('mr-') || v.name.toLowerCase().includes('marathi');
        });
      } else if (langCode === 'hi') {
        matchedVoice = vs.find(v => {
          const l = v.lang.toLowerCase();
          return l === 'hi' || l.startsWith('hi-') || v.name.toLowerCase().includes('hindi');
        });
      } else {
        matchedVoice = vs.find(v => v.lang.toLowerCase().startsWith('en'));
      }
    }

    if (hasSpeechSynthesis && matchedVoice) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(clean.substring(0, 350));
      utterance.lang = matchedVoice.lang || targetLang;
      utterance.voice = matchedVoice;
      utterance.rate = 0.92;
      utterance.pitch = 1.0;
      utterance.onstart = () => {
        if (generation === speechGenerationRef.current) setSpeechStatus('speaking');
      };
      utterance.onend = () => {
        if (generation === speechGenerationRef.current) setSpeechStatus('idle');
      };
      utterance.onpause = () => {
        if (generation === speechGenerationRef.current) setSpeechStatus('paused');
      };
      utterance.onresume = () => {
        if (generation === speechGenerationRef.current) setSpeechStatus('speaking');
      };
      utterance.onerror = () => {
        if (generation === speechGenerationRef.current) {
          void playBackendTts(clean, langCode, generation);
        }
      };

      setTimeout(() => {
        if (generation !== speechGenerationRef.current) return;
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        setSpeechStatus('speaking');
        window.speechSynthesis.speak(utterance);
      }, 50);
      return;
    }

    // Native voice unavailable for requested language — use secure backend TTS service
    void playBackendTts(clean, langCode, generation);
  };

  const toggleListening = () => {
    stopSpeaking();
    if (!isSpeechSupported || !recognitionRef.current) {
      setMicError('Voice input is not supported in this browser. Please type your question.');
      return;
    }
    setMicError(null);
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setInput('');
      try {
        recognitionRef.current.abort();
        recognitionRef.current.lang = selectedLang;
        setTimeout(() => {
          try {
            recognitionRef.current.start();
            setIsListening(true);
          } catch {
            setIsListening(false);
            setMicError('Unable to access microphone. Check browser permissions.');
          }
        }, 50);
      } catch {
        setIsListening(false);
        setMicError('Unable to start microphone.');
      }
    }
  };

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || isSending) return;
    stopSpeaking();
    if (isListening && recognitionRef.current) { recognitionRef.current.stop(); setIsListening(false); }

    const userMsg: Message = { id: Math.random().toString(), sender: 'user', text: textToSend, timestamp: new Date() };
    const recentHistory = messages
      .filter((m) => m.id !== 'init')
      .slice(-8)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setMicError(null);
    setTtsNotice(null);
    setIsSending(true);

    // Auto-detect query language and sync selected language state
    const detectedLang = detectQueryLanguage(textToSend, selectedLang);
    let activeLang = selectedLang;
    if (detectedLang === 'mr' && selectedLang !== 'mr-IN') {
      activeLang = 'mr-IN';
      setSelectedLang('mr-IN');
    } else if (detectedLang === 'hi' && selectedLang !== 'hi-IN') {
      activeLang = 'hi-IN';
      setSelectedLang('hi-IN');
    }

    // Get latest real-time data including immediate local edits
    const freshLiveData = getLatestLiveData(liveData);

    // Build context with live data for backend prompt with explicit language instruction
    let context = buildContext(freshLiveData);
    if (detectedLang === 'mr' || activeLang === 'mr-IN') {
      context += '\n\n[CRITICAL SYSTEM INSTRUCTION: The user is speaking/asking in MARATHI. You MUST reply completely in MARATHI language using Devanagari script.]';
    } else if (detectedLang === 'hi' || activeLang === 'hi-IN') {
      context += '\n\n[CRITICAL SYSTEM INSTRUCTION: The user is speaking/asking in HINDI. You MUST reply completely in HINDI language using Devanagari script.]';
    }

    let aiReplyText = '';

    try {
      // Try configured backend API (Vite proxy in dev, VITE_API_BASE_URL in production)
      const response = await fetch(getApiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: textToSend, context, history: recentHistory }),
      }).catch(() => null);

      if (response && response.ok) {
        const data = await response.json();
        aiReplyText = data.reply || data.response || data.message;
      } else {
        throw new Error('Backend unavailable');
      }
    } catch {
      // Local smart fallback with live data and language selection
      aiReplyText = generateLocalResponse(textToSend, freshLiveData, activeLang);
    } finally {
      setIsSending(false);
    }

    const aiMsg: Message = { id: Math.random().toString(), sender: 'ai', text: aiReplyText, timestamp: new Date() };
    setMessages(prev => [...prev, aiMsg]);
    speakResponse(aiReplyText, activeLang);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-white rounded-2xl overflow-hidden border border-zinc-800 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${isLoadingData ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
          <span className="font-headline font-bold text-xs text-zinc-200">Portfolio Assistant 3.0</span>
          {isLoadingData && <span className="text-[9px] text-amber-400 font-semibold">fetching data…</span>}
          {!isLoadingData && liveData.loaded && (
            <span className="text-[9px] text-emerald-400 font-semibold">
              {liveData.projects.length}P • {liveData.certificates.length}C live
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Refresh button */}
          <button
            onClick={refreshData}
            disabled={isLoadingData}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer disabled:opacity-40"
            title="Refresh live data from database"
            aria-label="Refresh live data from database"
          >
            <RefreshCw size={12} className={isLoadingData ? 'animate-spin' : ''} />
          </button>

          <select
            aria-label="Select speech language"
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value as any)}
            className="bg-zinc-800 text-zinc-300 text-[10px] font-bold px-2 py-1 rounded-md border border-zinc-700 focus:outline-none cursor-pointer"
          >
            <option value="en-US">English (EN)</option>
            <option value="hi-IN">हिंदी (HI)</option>
            <option value="mr-IN">मराठी (MR)</option>
          </select>

          {(speechStatus === 'speaking' || speechStatus === 'paused') && (
            <>
              <button
                onClick={togglePauseResumeSpeech}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                title={speechStatus === 'paused' ? 'Resume speech' : 'Pause speech'}
                aria-label={speechStatus === 'paused' ? 'Resume speech' : 'Pause speech'}
              >
                {speechStatus === 'paused' ? <Play size={12} className="text-emerald-400" /> : <Pause size={12} className="text-amber-400" />}
              </button>
              <button
                onClick={stopSpeaking}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-red-400 transition-colors cursor-pointer"
                title="Stop speech"
                aria-label="Stop speech"
              >
                <Square size={12} />
              </button>
            </>
          )}
          {speechStatus === 'loading' && (
            <span className="text-[10px] text-amber-400 flex items-center gap-1" aria-live="polite">
              <Loader2 size={12} className="animate-spin" />
            </span>
          )}

          <button
            onClick={() => { if (isMuted) { setIsMuted(false); } else { setIsMuted(true); stopSpeaking(); } }}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
            title={isMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
            aria-label={isMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
          >
            {isMuted ? <VolumeX size={14} className="text-red-400" /> : <Volume2 size={14} className="text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div role="log" aria-live="polite" aria-label="AI assistant conversation" className="flex-1 overflow-y-auto p-4 space-y-4 font-sans text-xs">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.sender === 'ai' && (
              <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
                <Sparkles size={12} className="text-primary" />
              </div>
            )}
            <div
              className={`max-w-[85%] px-4 py-3 rounded-2xl whitespace-pre-wrap leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-primary text-white rounded-br-none font-medium shadow-md'
                  : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-none shadow-sm'
              }`}
            >
              <div>{msg.text}</div>
              {msg.sender === 'ai' && (
                <div className="mt-2 pt-1.5 border-t border-zinc-800/70 flex justify-end">
                  <button
                    type="button"
                    onClick={() => speakResponse(msg.text, selectedLang, true)}
                    className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-emerald-400 transition-colors cursor-pointer"
                    aria-label="Listen to this response"
                  >
                    <Volume2 size={11} /> Listen
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {isSending && (
          <div className="flex justify-start" aria-live="polite">
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
              <Loader2 size={12} className="text-primary animate-spin" />
            </div>
            <div className="px-4 py-2.5 rounded-2xl rounded-bl-none bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs">
              Thinking…
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {(micError || ttsNotice) && (
        <div role="status" className="px-4 py-1.5 bg-red-950/80 border-t border-red-800/50 text-red-300 text-[10px] flex items-center gap-1.5">
          <AlertCircle size={12} className="flex-shrink-0" />
          <span>{micError || ttsNotice}</span>
        </div>
      )}

      {/* Input controls */}
      <div className="p-3 bg-zinc-900 border-t border-zinc-800 flex items-center gap-2">
        <button
          onClick={toggleListening}
          className={`p-2.5 rounded-xl transition-all cursor-pointer ${
            isListening
              ? 'bg-red-600 text-white animate-pulse shadow-lg shadow-red-600/30'
              : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700'
          }`}
          title={isListening ? 'Stop listening' : 'Start voice input'}
          aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
        >
          {isListening ? <Square size={16} /> : <Mic size={16} />}
        </button>

        <input
          type="text"
          aria-label="Ask the AI portfolio assistant"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSend(input); }}
          placeholder="Ask about skills, projects, certificates…"
          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-primary transition-colors"
        />

        <button
          onClick={() => handleSend(input)}
          disabled={isSending || !input.trim()}
          aria-label="Send message"
          className="p-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all cursor-pointer shadow-md disabled:opacity-50"
        >
          {isSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </div>
    </div>
  );
}

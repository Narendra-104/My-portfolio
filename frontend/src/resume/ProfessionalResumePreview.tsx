import React, { useEffect, useState } from 'react';
import {
  Mail,
  MapPin,
  Globe,
  Linkedin,
  Github,
  User,
  Briefcase,
  FolderGit2,
  GraduationCap,
} from 'lucide-react';
import type { ResumeData } from './resumeData';

interface ResumePreviewProps {
  data: ResumeData;
  id?: string;
}

/**
 * Executive Two-Column Navy & Light-Gray Professional Resume matching the
 * classic modern template: full-width dark navy header, overlapping circular
 * portfolio portrait, left sidebar (Contact, Skills, Certifications, Focus),
 * and right timeline column (Profile, Work Experience, Projects, Education).
 */
export const ProfessionalResumePreview: React.FC<ResumePreviewProps> = ({ data, id }) => {
  const [imgSrc, setImgSrc] = useState(data.avatarImage);

  useEffect(() => {
    setImgSrc(data.avatarImage);
  }, [data.avatarImage]);

  return (
    <article
      id={id}
      aria-label="Professional Resume Preview"
      className="mx-auto w-full max-w-[794px] bg-white text-slate-800 border border-slate-200 shadow-lg font-sans text-[12px] leading-snug select-text overflow-x-hidden print:overflow-visible"
    >
      {/* Top Dark Slate-Navy Banner */}
      <header className="resume-pro-header bg-[#223142] text-white px-6 py-6 sm:px-8 sm:py-7">
        <div className="sm:pl-[34%]">
          <div className="sm:pl-5 text-center sm:text-left">
            <h3 className="text-2xl sm:text-[26px] font-bold uppercase tracking-[0.06em] text-white leading-tight">
              {data.name}
            </h3>
            <p className="text-xs sm:text-[13px] font-medium uppercase tracking-[0.16em] text-slate-200 mt-1">
              {data.role}
            </p>
          </div>
        </div>
      </header>

      {/* Two-Column Body */}
      <div className="resume-pro-grid grid grid-cols-1 sm:grid-cols-[34%_66%]">
        {/* Left Sidebar (Light Gray) */}
        <aside className="bg-[#F0F1F3] px-5 pb-6 pt-5 sm:pt-20 relative border-r border-slate-200/80">
          {/* Overlapping Circular Portfolio Photo */}
          <div className="sm:absolute sm:-top-16 sm:left-1/2 sm:-translate-x-1/2 flex justify-center mb-4 sm:mb-0">
            <div className="w-28 h-28 sm:w-[122px] sm:h-[122px] rounded-full border-[5px] border-white bg-slate-200 shadow-md overflow-hidden">
              <img
                src={imgSrc}
                alt={data.name}
                onError={() => {
                  if (imgSrc !== data.fallbackAvatarImage) {
                    setImgSrc(data.fallbackAvatarImage);
                  }
                }}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          <div className="space-y-5">
            {/* CONTACT */}
            <section>
              <h4 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1 mb-2.5">
                Contact
              </h4>
              <ul className="space-y-2 text-[11px] text-slate-700">
                <li className="flex items-start gap-2">
                  <MapPin size={12} className="text-[#223142] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{data.contact.location}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Mail size={12} className="text-[#223142] shrink-0 mt-0.5" aria-hidden="true" />
                  <a
                    href={`mailto:${data.contact.email}`}
                    className="text-slate-800 hover:text-[#223142] underline decoration-slate-400 break-all"
                  >
                    {data.contact.email}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <Globe size={12} className="text-[#223142] shrink-0 mt-0.5" aria-hidden="true" />
                  <a
                    href={data.contact.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-800 hover:text-[#223142] underline decoration-slate-400 break-all"
                  >
                    {data.contact.portfolioLabel}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <Linkedin size={12} className="text-[#223142] shrink-0 mt-0.5" aria-hidden="true" />
                  <a
                    href={data.contact.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-800 hover:text-[#223142] underline decoration-slate-400 break-all"
                  >
                    {data.contact.linkedinLabel}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <Github size={12} className="text-[#223142] shrink-0 mt-0.5" aria-hidden="true" />
                  <a
                    href={data.contact.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-800 hover:text-[#223142] underline decoration-slate-400 break-all"
                  >
                    {data.contact.githubLabel}
                  </a>
                </li>
              </ul>
            </section>

            {/* SKILLS */}
            {data.allSkills.length > 0 && (
              <section>
                <h4 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1 mb-2">
                  Skills
                </h4>
                <ul className="space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                  {data.allSkills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* CERTIFICATIONS */}
            {data.certificates.length > 0 && (
              <section>
                <h4 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1 mb-2">
                  Certifications
                </h4>
                <ul className="space-y-2 text-[11px] text-slate-700">
                  {data.certificates.map((cert, index) => (
                    <li key={cert.id || `${cert.title}-${index}`} className="break-inside-avoid">
                      <div className="font-semibold text-[#223142] leading-snug">
                        {cert.title}
                      </div>
                      <div className="text-[10.5px] text-slate-600">
                        {[cert.issuer, cert.date].filter(Boolean).join(' • ')}
                        {cert.verifyUrl && (
                          <>
                            {' '}
                            <a
                              href={cert.verifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#1E3A8A] underline hover:text-[#0F294A]"
                            >
                              [Verify]
                            </a>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* TECHNICAL FOCUS / ACHIEVEMENTS */}
            {data.achievements.length > 0 && (
              <section className="break-inside-avoid">
                <h4 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1 mb-2">
                  Achievements &amp; Focus
                </h4>
                <ul className="space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                  {data.achievements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </aside>

        {/* Right Main Column (Timeline Aesthetic) */}
        <div className="bg-white px-5 py-5 sm:px-7 sm:py-6 space-y-4">
          {/* PROFILE */}
          <section>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="w-6 h-6 rounded-full bg-[#223142] text-white flex items-center justify-center shrink-0">
                <User size={12} aria-hidden="true" />
              </span>
              <h4 className="flex-1 text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1">
                Profile
              </h4>
            </div>
            <div className="ml-3 pl-5 border-l border-slate-400/70 relative py-0.5">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-[#223142] absolute -left-[4.5px] top-1.5"
              />
              <p className="text-[11.5px] text-slate-700 whitespace-pre-line leading-relaxed">
                {data.summary}
              </p>
              {data.careerObjective && data.careerObjective !== data.summary && (
                <p className="mt-1 text-[11px] text-slate-600 whitespace-pre-line">
                  <span className="font-semibold text-[#223142]">Objective: </span>
                  {data.careerObjective}
                </p>
              )}
            </div>
          </section>

          {/* WORK EXPERIENCE */}
          {data.experiences.length > 0 && (
            <section>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-6 h-6 rounded-full bg-[#223142] text-white flex items-center justify-center shrink-0">
                  <Briefcase size={12} aria-hidden="true" />
                </span>
                <h4 className="flex-1 text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1">
                  Work Experience
                </h4>
              </div>

              <div className="ml-3 pl-5 border-l border-slate-400/70 space-y-3">
                {data.experiences.map((exp, index) => (
                  <div
                    key={exp.id || `${exp.role}-${index}`}
                    className="relative break-inside-avoid"
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#223142] absolute -left-[24.5px] top-1.5"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
                      <div className="font-bold text-[#223142] text-[12px]">
                        {exp.company || exp.role}
                      </div>
                      {exp.period && (
                        <div className="text-[10.5px] font-semibold text-slate-600 shrink-0">
                          {exp.period}
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-slate-700">
                      {exp.role}
                      {exp.location ? ` • ${exp.location}` : ''}
                    </div>
                    {exp.description && (
                      <p className="mt-0.5 text-[11px] text-slate-600">{exp.description}</p>
                    )}
                    {exp.bullets && exp.bullets.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                        {exp.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PROJECTS */}
          {data.projects.length > 0 && (
            <section>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-6 h-6 rounded-full bg-[#223142] text-white flex items-center justify-center shrink-0">
                  <FolderGit2 size={12} aria-hidden="true" />
                </span>
                <h4 className="flex-1 text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1">
                  Projects
                </h4>
              </div>

              <div className="ml-3 pl-5 border-l border-slate-400/70 space-y-2.5">
                {data.projects.map((proj, index) => (
                  <div
                    key={proj.id || `${proj.title}-${index}`}
                    className="relative break-inside-avoid"
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#223142] absolute -left-[24.5px] top-1.5"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                      <div className="font-bold text-[#223142] text-[12px]">
                        {proj.title}
                        {proj.category ? (
                          <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            [{proj.category}]
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2.5 text-[10.5px] font-medium shrink-0">
                        {proj.github && (
                          <a
                            href={proj.github}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1E3A8A] underline hover:text-[#0F294A]"
                          >
                            GitHub
                          </a>
                        )}
                        {proj.link && (
                          <a
                            href={proj.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1E3A8A] underline hover:text-[#0F294A]"
                          >
                            Live Demo
                          </a>
                        )}
                      </div>
                    </div>
                    {proj.tags && proj.tags.length > 0 && (
                      <p className="text-[10.5px] text-[#1E3A8A] font-medium mt-0.5">
                        {proj.tags.join(' · ')}
                      </p>
                    )}
                    {proj.description && (
                      <p className="mt-0.5 text-[11px] text-slate-700">{proj.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* EDUCATION */}
          <section className="break-inside-avoid">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-6 h-6 rounded-full bg-[#223142] text-white flex items-center justify-center shrink-0">
                <GraduationCap size={12} aria-hidden="true" />
              </span>
              <h4 className="flex-1 text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#223142] border-b border-slate-400/70 pb-1">
                Education
              </h4>
            </div>

            <div className="ml-3 pl-5 border-l border-slate-400/70 relative">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-[#223142] absolute -left-[4.5px] top-1.5"
              />
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
                <div className="font-bold text-[#223142] text-[12px]">
                  {data.education.degree}
                </div>
                <div className="text-[10.5px] font-semibold text-slate-600">
                  {data.education.period}
                </div>
              </div>
              <div className="text-[11px] text-slate-700 font-medium">
                {data.education.institution}
                {data.education.cgpa ? ` | CGPA: ${data.education.cgpa}` : ''}
              </div>
              {data.education.honors && data.education.honors.length > 0 && (
                <div className="text-[10.5px] text-slate-600 mt-0.5">
                  {data.education.honors.join(' • ')}
                </div>
              )}
              {data.education.details && (
                <p className="mt-0.5 text-[11px] text-slate-700">{data.education.details}</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </article>
  );
};

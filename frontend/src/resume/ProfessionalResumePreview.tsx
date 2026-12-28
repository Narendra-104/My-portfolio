import React from 'react';
import type { ResumeData } from './resumeData';

interface ResumePreviewProps {
  data: ResumeData;
  id?: string;
}

/**
 * Executive Navy-Blue & White Professional Resume preview.
 * Renders the exact same verified ResumeData as the ATS template
 * with refined visual hierarchy, clean dividers, and no profile photo.
 */
export const ProfessionalResumePreview: React.FC<ResumePreviewProps> = ({ data, id }) => {
  return (
    <article
      id={id}
      aria-label="Professional Resume Preview"
      className="mx-auto w-full max-w-[794px] bg-white text-slate-800 border border-slate-200 shadow-lg font-sans text-[13px] leading-relaxed select-text overflow-x-hidden print:overflow-visible"
    >
      {/* Navy Executive Header */}
      <header className="bg-[#0F294A] text-white px-6 py-7 sm:px-10 sm:py-8">
        <h3 className="text-2xl sm:text-[28px] font-bold tracking-tight text-white">
          {data.name}
        </h3>
        <p className="text-sm font-medium text-sky-200 mt-1">
          {data.role}
        </p>

        <div className="mt-4 pt-3.5 border-t border-white/20 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-100">
          <span>{data.contact.location}</span>
          <a
            href={`mailto:${data.contact.email}`}
            className="text-sky-200 hover:text-white underline decoration-sky-300/60 break-all"
          >
            {data.contact.email}
          </a>
          <a
            href={data.contact.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-200 hover:text-white underline decoration-sky-300/60"
          >
            {data.contact.linkedinLabel}
          </a>
          <a
            href={data.contact.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-200 hover:text-white underline decoration-sky-300/60"
          >
            {data.contact.githubLabel}
          </a>
          <a
            href={data.contact.portfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-200 hover:text-white underline decoration-sky-300/60 break-all"
          >
            {data.contact.portfolioLabel}
          </a>
        </div>
      </header>

      <div className="px-6 py-7 sm:px-10 sm:py-8 space-y-6">
        {/* Executive Summary */}
        <section>
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-2.5">
            Profile Summary
          </h4>
          <p className="text-slate-700 whitespace-pre-line">{data.summary}</p>
          {data.careerObjective && data.careerObjective !== data.summary && (
            <p className="mt-2 pl-3 border-l-2 border-[#1E3A8A] text-slate-700 whitespace-pre-line">
              <span className="font-semibold text-[#0F294A]">Objective: </span>
              {data.careerObjective}
            </p>
          )}
        </section>

        {/* Core Competencies */}
        {data.skillGroups.length > 0 && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-2.5">
              Core Technical Skills
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.skillGroups.map((group) => (
                <div
                  key={group.label}
                  className="bg-slate-50 border border-slate-200/80 rounded-md px-3.5 py-2.5"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A] mb-1">
                    {group.label}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {group.items.join(' • ')}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Experience & Internships */}
        {data.experiences.length > 0 && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-3">
              Experience &amp; Internships
            </h4>
            <div className="space-y-4">
              {data.experiences.map((exp, index) => (
                <div
                  key={exp.id || `${exp.role}-${index}`}
                  className="pl-3.5 border-l-2 border-[#0F294A]/30 break-inside-avoid"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
                    <div className="font-bold text-[#0F294A] text-[14px]">
                      {exp.role}
                      {(exp.company || exp.location) && (
                        <span className="font-medium text-xs text-slate-600">
                          {` — ${[exp.company, exp.location].filter(Boolean).join(' • ')}`}
                        </span>
                      )}
                    </div>
                    {exp.period && (
                      <div className="text-xs font-semibold text-[#1E3A8A] shrink-0">
                        {exp.period}
                      </div>
                    )}
                  </div>
                  {exp.description && (
                    <p className="mt-1 text-slate-700">{exp.description}</p>
                  )}
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul className="mt-1.5 list-disc pl-5 space-y-0.5 text-slate-700">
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

        {/* Projects */}
        {data.projects.length > 0 && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-3">
              Featured Projects
            </h4>
            <div className="space-y-4">
              {data.projects.map((proj, index) => (
                <div key={proj.id || `${proj.title}-${index}`} className="break-inside-avoid">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                    <div className="font-bold text-[#0F294A] text-[14px]">
                      {proj.title}
                      {proj.category ? (
                        <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                          [{proj.category}]
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs font-medium">
                      {proj.github && (
                        <a
                          href={proj.github}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1E3A8A] underline hover:text-[#0F294A]"
                        >
                          Source Code
                        </a>
                      )}
                      {proj.link && (
                        <a
                          href={proj.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1E3A8A] underline hover:text-[#0F294A]"
                        >
                          Live Project
                        </a>
                      )}
                    </div>
                  </div>
                  {proj.tags && proj.tags.length > 0 && (
                    <p className="text-xs text-[#1E3A8A] font-medium mt-0.5">
                      {proj.tags.join(' · ')}
                    </p>
                  )}
                  {proj.description && (
                    <p className="mt-1 text-slate-700">{proj.description}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Education */}
        <section className="break-inside-avoid">
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-2.5">
            Education
          </h4>
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
            <div className="font-bold text-[#0F294A] text-[14px]">
              {data.education.degree}
            </div>
            <div className="text-xs font-semibold text-[#1E3A8A]">
              {data.education.period}
            </div>
          </div>
          <div className="text-slate-700 font-medium">
            {data.education.institution}
            {data.education.cgpa ? ` (CGPA: ${data.education.cgpa})` : ''}
          </div>
          {data.education.details && (
            <p className="mt-1.5 text-slate-700">{data.education.details}</p>
          )}
          {data.education.honors && data.education.honors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 space-y-1 text-slate-700">
              {data.education.honors.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </section>

        {/* Certifications */}
        {data.certificates.length > 0 && (
          <section>
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-2.5">
              Certifications
            </h4>
            <ul className="space-y-1.5 text-slate-700">
              {data.certificates.map((cert, index) => (
                <li key={cert.id || `${cert.title}-${index}`} className="break-inside-avoid">
                  <span className="font-semibold text-[#0F294A]">{cert.title}</span>
                  {cert.issuer ? ` — ${cert.issuer}` : ''}
                  {cert.date ? ` (${cert.date})` : ''}
                  {cert.verifyUrl && (
                    <>
                      {' '}
                      <a
                        href={cert.verifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-[#1E3A8A] underline hover:text-[#0F294A]"
                      >
                        Verify Credential
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Achievements & Competitions */}
        {data.achievements.length > 0 && (
          <section className="break-inside-avoid">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0F294A] border-b-2 border-[#1E3A8A]/25 pb-1.5 mb-2.5">
              Achievements &amp; Competitions
            </h4>
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              {data.achievements.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
};

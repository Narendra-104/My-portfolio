import React from 'react';
import type { ResumeData } from './resumeData';

interface ResumePreviewProps {
  data: ResumeData;
  id?: string;
}

/**
 * Clean single-column black-and-white ATS Resume preview.
 * Renders selectable text, clickable links, standard section headings,
 * and avoids decorative graphics, skill-rating bars, or complex tables.
 */
export const AtsResumePreview: React.FC<ResumePreviewProps> = ({ data, id }) => {
  return (
    <article
      id={id}
      aria-label="ATS Resume Preview"
      className="mx-auto w-full max-w-[794px] bg-white text-neutral-900 border border-neutral-300 shadow-sm px-6 py-8 sm:px-10 sm:py-10 font-sans text-[13px] leading-relaxed select-text"
    >
      {/* Header */}
      <header className="border-b-2 border-neutral-900 pb-4 mb-5">
        <h3 className="text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950 uppercase">
          {data.name}
        </h3>
        <p className="text-sm font-semibold text-neutral-800 mt-0.5">
          {data.role}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-800">
          <span>{data.contact.location}</span>
          <span aria-hidden="true">|</span>
          <a
            href={`mailto:${data.contact.email}`}
            className="underline decoration-neutral-400 hover:decoration-neutral-900 text-neutral-900 break-all"
          >
            {data.contact.email}
          </a>
          <span aria-hidden="true">|</span>
          <a
            href={data.contact.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-neutral-400 hover:decoration-neutral-900 text-neutral-900"
          >
            {data.contact.linkedinLabel}
          </a>
          <span aria-hidden="true">|</span>
          <a
            href={data.contact.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-neutral-400 hover:decoration-neutral-900 text-neutral-900"
          >
            {data.contact.githubLabel}
          </a>
          <span aria-hidden="true">|</span>
          <a
            href={data.contact.portfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-neutral-400 hover:decoration-neutral-900 text-neutral-900 break-all"
          >
            {data.contact.portfolioLabel}
          </a>
        </div>
      </header>

      {/* Summary */}
      <section className="mb-5">
        <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2">
          Professional Summary
        </h4>
        <p className="text-neutral-800 whitespace-pre-line">{data.summary}</p>
        {data.careerObjective && data.careerObjective !== data.summary && (
          <p className="text-neutral-700 mt-1.5 whitespace-pre-line">
            <span className="font-semibold text-neutral-900">Career Objective: </span>
            {data.careerObjective}
          </p>
        )}
      </section>

      {/* Skills */}
      {data.skillGroups.length > 0 && (
        <section className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2">
            Technical Skills
          </h4>
          <ul className="space-y-1 text-neutral-800">
            {data.skillGroups.map((group) => (
              <li key={group.label}>
                <span className="font-semibold text-neutral-950">{group.label}: </span>
                <span>{group.items.join(', ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Experience */}
      {data.experiences.length > 0 && (
        <section className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2.5">
            Experience &amp; Internships
          </h4>
          <div className="space-y-3.5">
            {data.experiences.map((exp, index) => (
              <div key={exp.id || `${exp.role}-${index}`} className="break-inside-avoid">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
                  <div className="font-bold text-neutral-950">
                    {exp.role}
                    {exp.company ? ` — ${exp.company}` : ''}
                    {exp.location ? (
                      <span className="font-normal text-xs text-neutral-600">
                        {` (${exp.location})`}
                      </span>
                    ) : null}
                  </div>
                  {exp.period && (
                    <div className="text-xs font-medium text-neutral-700 shrink-0">
                      {exp.period}
                    </div>
                  )}
                </div>
                {exp.description && (
                  <p className="mt-0.5 text-neutral-800">{exp.description}</p>
                )}
                {exp.bullets && exp.bullets.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 space-y-0.5 text-neutral-800">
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
        <section className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2.5">
            Projects
          </h4>
          <div className="space-y-3.5">
            {data.projects.map((proj, index) => (
              <div key={proj.id || `${proj.title}-${index}`} className="break-inside-avoid">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <div className="font-bold text-neutral-950">
                    {proj.title}
                    {proj.category ? ` (${proj.category})` : ''}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {proj.github && (
                      <a
                        href={proj.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-neutral-800 hover:text-black"
                      >
                        GitHub
                      </a>
                    )}
                    {proj.link && (
                      <a
                        href={proj.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-neutral-800 hover:text-black"
                      >
                        Live Demo
                      </a>
                    )}
                  </div>
                </div>
                {proj.tags && proj.tags.length > 0 && (
                  <p className="text-xs text-neutral-700 mt-0.5">
                    <span className="font-semibold">Tech Stack: </span>
                    {proj.tags.join(', ')}
                  </p>
                )}
                {proj.description && (
                  <p className="mt-1 text-neutral-800">{proj.description}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      <section className="mb-5 break-inside-avoid">
        <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2">
          Education
        </h4>
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
          <div className="font-bold text-neutral-950">{data.education.degree}</div>
          <div className="text-xs font-medium text-neutral-700">
            {data.education.period}
          </div>
        </div>
        <div className="text-neutral-800">
          {data.education.institution}
          {data.education.cgpa ? ` (CGPA: ${data.education.cgpa})` : ''}
        </div>
        {data.education.details && (
          <p className="mt-1 text-neutral-800">{data.education.details}</p>
        )}
        {data.education.honors && data.education.honors.length > 0 && (
          <ul className="mt-1.5 list-disc pl-5 space-y-0.5 text-neutral-800">
            {data.education.honors.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </section>

      {/* Certifications */}
      {data.certificates.length > 0 && (
        <section className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2">
            Certifications
          </h4>
          <ul className="space-y-1.5 text-neutral-800">
            {data.certificates.map((cert, index) => (
              <li key={cert.id || `${cert.title}-${index}`} className="break-inside-avoid">
                <span className="font-semibold text-neutral-950">{cert.title}</span>
                {cert.issuer ? ` — ${cert.issuer}` : ''}
                {cert.date ? ` (${cert.date})` : ''}
                {cert.verifyUrl && (
                  <>
                    {' '}
                    <a
                      href={cert.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs underline text-neutral-800 hover:text-black"
                    >
                      [Verify Credential]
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
          <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-950 border-b border-neutral-400 pb-1 mb-2">
            Achievements &amp; Competitions
          </h4>
          <ul className="list-disc pl-5 space-y-1 text-neutral-800">
            {data.achievements.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
};

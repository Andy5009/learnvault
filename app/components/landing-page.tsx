'use client';

import { useEffect, useState } from 'react';
import { fetchPublicItems, type PublicResource, type PublicSubject } from '../../lib/public-data';

type LandingPageProps = {
  setPage: (page: string) => void;
  onExploreSubject: (subject: string) => void;
};

type ResourceSectionProps = {
  items: PublicResource[];
  loading: boolean;
  error: string;
  retry: () => void;
  onExplore: (subject?: string) => void;
};

const featuredSubjects = [
  { name: 'Programming', symbol: '</>', tone: 'blue' },
  { name: 'Mathematics', symbol: '∑', tone: 'violet' },
  { name: 'Networking', symbol: '⌁', tone: 'teal' },
  { name: 'Database Systems', symbol: '▤', tone: 'orange' },
];

const previewResources: PublicResource[] = [
  { resource_id: -1, title: 'Java Basics for Beginners', subject_name: 'Programming', level_name: 'Beginner', type_name: 'PDF', description: 'Learn the fundamentals of Java with clear examples and practical exercises.', instructor: 'LearnVault' },
  { resource_id: -2, title: 'Calculus Study Guide', subject_name: 'Mathematics', level_name: 'Intermediate', type_name: 'Study guide', description: 'Step-by-step explanations to practise derivatives and solutions.', instructor: 'LearnVault' },
  { resource_id: -3, title: 'Computer Networks Overview', subject_name: 'Networking', level_name: 'Beginner', type_name: 'Notes', description: 'Understand how networks work and explore essential protocols.', instructor: 'LearnVault' },
  { resource_id: -4, title: 'SQL Fundamentals', subject_name: 'Database Systems', level_name: 'Beginner', type_name: 'Video', description: 'Learn to write and manage SQL queries with confidence.', instructor: 'LearnVault' },
];

export function subjectCoverClass(name: string) {
  const subject = name.toLowerCase();
  if (['program', 'software', 'coding', 'java', 'python'].some(term => subject.includes(term))) return 'home-cover-programming';
  if (['math', 'calculus', 'algebra', 'statistics'].some(term => subject.includes(term))) return 'home-cover-mathematics';
  if (['network', 'cyber', 'internet'].some(term => subject.includes(term))) return 'home-cover-networking';
  if (['database', 'sql'].some(term => subject.includes(term))) return 'home-cover-database';
  if (['data science', 'analytics'].some(term => subject.includes(term))) return 'home-cover-data-science';
  if (['design', 'ux', 'ui'].some(term => subject.includes(term))) return 'home-cover-design';
  return 'home-cover-learning';
}

function subjectSymbol(name: string) {
  const subject = featuredSubjects.find(item => item.name.toLowerCase() === name.toLowerCase());
  return subject?.symbol ?? '✳';
}

function subjectTone(name: string) {
  const subject = featuredSubjects.find(item => item.name.toLowerCase() === name.toLowerCase());
  return subject?.tone ?? 'blue';
}

function ResourceSection({ items, loading, error, retry, onExplore }: ResourceSectionProps) {
  const isPreview = items.length === 0;
  const displayedItems = isPreview ? previewResources : items.slice(0, 4);

  return (
    <section className="home-section" aria-labelledby="featured-resources-title">
      <div className="home-section-heading">
        <div>
          <span className="home-eyebrow">FEATURED RESOURCES</span>
          <h2 id="featured-resources-title">Explore top learning resources</h2>
          <p className="home-section-subtitle">Access high-quality study material, documents and videos from one place.</p>
        </div>
        <button className="home-text-link" onClick={() => onExplore()}>View all resources <span>→</span></button>
      </div>
      {loading ? (
        <p className="home-message" role="status">Loading approved resources…</p>
      ) : error ? (
        <div className="home-message home-message-error" role="alert">
          <span>{error}</span>
          <button className="home-text-link" onClick={retry}>Try again</button>
        </div>
      ) : (
        <>
          {isPreview && <p className="home-preview-note">Sample content is shown until an administrator publishes resources.</p>}
          <div className="home-resource-grid">
            {displayedItems.map(item => (
              <article className="home-resource-card" key={item.resource_id}>
                <div className={`home-resource-art ${subjectCoverClass(item.subject_name)}`}>
                  <small>{item.type_name}</small>
                </div>
                <div className="home-resource-body">
                  <div className="home-resource-meta">
                    <span>{item.subject_name}</span>
                    <span>{item.level_name ?? 'Level not specified'}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description || 'A learning resource selected for the LearnVault community.'}</p>
                  <button className="home-resource-link" onClick={() => onExplore(item.subject_name)}>Explore {item.subject_name} <span>↗</span></button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function LandingPage({ setPage, onExploreSubject }: LandingPageProps) {
  const [resources, setResources] = useState<PublicResource[]>([]);
  const [subjects, setSubjects] = useState<PublicSubject[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [resourcesError, setResourcesError] = useState('');
  const [subjectsError, setSubjectsError] = useState('');
  const [resourceRetry, setResourceRetry] = useState(0);
  const [subjectRetry, setSubjectRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPublicItems<PublicResource>('resources')
      .then(items => { if (active) setResources(items); })
      .catch(error => {
        if (active) setResourcesError(error instanceof Error ? error.message : 'Unable to load approved resources.');
      })
      .finally(() => { if (active) setResourcesLoading(false); });
    return () => { active = false; };
  }, [resourceRetry]);

  useEffect(() => {
    let active = true;
    fetchPublicItems<PublicSubject>('subjects')
      .then(items => { if (active) setSubjects(items); })
      .catch(error => {
        if (active) setSubjectsError(error instanceof Error ? error.message : 'Unable to load subjects.');
      })
      .finally(() => { if (active) setSubjectsLoading(false); });
    return () => { active = false; };
  }, [subjectRetry]);

  const subjectNames = new Set(featuredSubjects.map(subject => subject.name.toLowerCase()));
  const additionalSubjects = subjects.filter(subject => !subjectNames.has(subject.subject_name.toLowerCase()));
  const isSubjectPreview = !subjectsLoading && subjects.length === 0;

  return (
    <div className="home-landing">
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <span className="home-eyebrow">LEARN · GROW · ACHIEVE</span>
          <h1 id="home-hero-title">Your Knowledge.<br />Your Journey.<br /><span>Your Vault.</span></h1>
          <p>Find study guides, tutorials, and notes to build skills and reach your goals.</p>
          <div className="home-hero-actions">
            <button className="home-button home-button-primary" onClick={() => setPage('Resources')}>Explore Resources <span>→</span></button>
            <button className="home-button home-button-secondary" onClick={() => setPage('Register')}>Register Now</button>
          </div>
          <div className="home-hero-highlights" aria-label="LearnVault benefits">
            <div><span aria-hidden="true">▤</span><span><strong>Quality Resources</strong><small>Curated for your growth</small></span></div>
            <div><span aria-hidden="true">◈</span><span><strong>Expert Support</strong><small>Help when you need it</small></span></div>
            <div><span aria-hidden="true">✦</span><span><strong>Build Your Future</strong><small>Learn at your own pace</small></span></div>
          </div>
        </div>
      </section>

      <ResourceSection
        items={resources}
        loading={resourcesLoading}
        error={resourcesError}
        retry={() => {
          setResourcesLoading(true);
          setResourcesError('');
          setResourceRetry(value => value + 1);
        }}
        onExplore={subject => subject ? onExploreSubject(subject) : setPage('Resources')}
      />

      <section className="home-section" aria-labelledby="browse-subjects-title">
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">EXPLORE BY SUBJECT</span>
            <h2 id="browse-subjects-title">Find what you’re interested in</h2>
            <p className="home-section-subtitle">Choose from a variety of subjects and explore resources that match your goals.</p>
          </div>
          <button className="home-text-link" onClick={() => setPage('Subjects')}>View all subjects <span>→</span></button>
        </div>
        <div className="home-subject-grid">
          {featuredSubjects.map(subject => (
            <button className="home-subject-card" key={subject.name} onClick={() => onExploreSubject(subject.name)}>
              <span className={`home-subject-cover ${subjectCoverClass(subject.name)}`} aria-hidden="true" />
              <span className={`home-subject-icon ${subject.tone}`}>{subject.symbol}</span>
              <strong>{subject.name}</strong>
              <small>Explore study materials <span>↗</span></small>
            </button>
          ))}
          {additionalSubjects.map(subject => (
            <button className="home-subject-card" key={subject.subject_id} onClick={() => onExploreSubject(subject.subject_name)}>
              <span className={`home-subject-cover ${subjectCoverClass(subject.subject_name)}`} aria-hidden="true" />
              <span className={`home-subject-icon ${subjectTone(subject.subject_name)}`}>{subjectSymbol(subject.subject_name)}</span>
              <strong>{subject.subject_name}</strong>
              <small>{subject.description || 'Explore study materials'} <span>↗</span></small>
            </button>
          ))}
        </div>
        {subjectsLoading && <p className="home-inline-note" role="status">Loading more subjects…</p>}
        {isSubjectPreview && <p className="home-inline-note">Example subjects are shown until an administrator adds active subjects.</p>}
        {subjectsError && (
          <p className="home-inline-note home-message-error" role="alert">
            {subjectsError} <button className="home-text-link" onClick={() => { setSubjectsLoading(true); setSubjectsError(''); setSubjectRetry(value => value + 1); }}>Try again</button>
          </p>
        )}
      </section>

      <section className="home-why" aria-labelledby="why-learnvault-title">
        <div className="home-why-copy">
          <span className="home-eyebrow">WHY LEARNVAULT</span>
          <h2 id="why-learnvault-title">Your success is our priority</h2>
          <p>We provide the tools, resources and support you need to make learning easier and reach your goals.</p>
          <button className="home-button home-button-primary" onClick={() => setPage('Resources')}>Explore resources <span>→</span></button>
        </div>
        <div className="home-benefit-grid">
          <article><span className="home-benefit-icon">▤</span><div><h3>Quality Resources</h3><p>Access curated notes and learning materials.</p></div></article>
          <article><span className="home-benefit-icon">◈</span><div><h3>Expert Support</h3><p>Get guidance while you learn.</p></div></article>
          <article><span className="home-benefit-icon">↗</span><div><h3>Build Your Future</h3><p>Grow your skills and reach your goals.</p></div></article>
          <article><span className="home-benefit-icon">✓</span><div><h3>Safe &amp; Reliable</h3><p>Find trusted resources in one place.</p></div></article>
        </div>
        <div className="home-why-art" aria-hidden="true" />
      </section>

      <section className="home-cta" aria-labelledby="home-cta-title">
        <div>
          <span className="home-eyebrow">MAKE YOUR NEXT MOVE</span>
          <h2 id="home-cta-title">Join LearnVault today</h2>
          <p>Create your account and start exploring resources for your next learning goal.</p>
        </div>
        <div className="home-cta-actions">
          <button className="home-button home-button-primary" onClick={() => setPage('Register')}>Create an account <span>→</span></button>
          <button className="home-button home-button-secondary" onClick={() => setPage('Resources')}>Explore resources</button>
        </div>
        <span className="home-cta-note">Plan. Learn. Grow.</span>
      </section>
    </div>
  );
}

type PublicResourcesPageProps = {
  query: string;
  setQuery: (query: string) => void;
  subject: string;
  setSubject: (subject: string) => void;
  level: string;
  setLevel: (level: string) => void;
  onOpenResource: (resource: PublicResource) => void;
};

export function PublicResourcesPage({
  query,
  setQuery,
  subject,
  setSubject,
  level,
  setLevel,
  onOpenResource,
}: PublicResourcesPageProps) {
  const [items, setItems] = useState<PublicResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPublicItems<PublicResource>('resources')
      .then(resources => { if (active) setItems(resources); })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load approved resources.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const isPreview = items.length === 0;
  const displayedItems = isPreview ? previewResources : items;
  const subjects = [...new Set([...featuredSubjects.map(item => item.name), ...items.map(item => item.subject_name)])].sort();
  const levels = [...new Set(displayedItems.flatMap(item => item.level_name ? [item.level_name] : []))].sort();
  const filteredItems = displayedItems.filter(item =>
    (subject === 'All subjects' || item.subject_name === subject)
    && (level === 'All levels' || item.level_name === level)
    && `${item.title} ${item.subject_name} ${item.type_name} ${item.description ?? ''}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <div className="public-page-heading">
        <span className="home-eyebrow">FIND YOUR NEXT SKILL</span>
        <h1>Explore resources</h1>
        <p>Browse approved study materials by subject, skill level, or format.</p>
      </div>
      <div className="filter-bar">
        <label className="filter-search">⌕ <input aria-label="Search resources" placeholder="Search resources…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <select aria-label="Filter by subject" value={subject} onChange={event => setSubject(event.target.value)}>
          <option>All subjects</option>
          {subjects.map(name => <option key={name}>{name}</option>)}
        </select>
        <select aria-label="Filter by skill level" value={level} onChange={event => setLevel(event.target.value)}>
          <option>All levels</option>
          {levels.map(name => <option key={name}>{name}</option>)}
        </select>
        <button className="outline-button compact" onClick={() => { setQuery(''); setSubject('All subjects'); setLevel('All levels'); }}>Reset filters</button>
      </div>
      {!loading && !error && isPreview && <p className="home-preview-note">Sample resources are shown for preview only; published library content will replace them.</p>}
      {loading ? (
        <p className="home-message" role="status">Loading approved resources…</p>
      ) : error ? (
        <div className="home-message home-message-error" role="alert">
          <span>{error}</span>
          <button className="home-text-link" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }}>Try again</button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state"><span>⌕</span><h3>{isPreview ? 'No sample resources match this filter' : 'No approved resources found'}</h3><p>Try a different search or subject.</p></div>
      ) : (
        <div className="resource-grid resource-grid-full">
          {filteredItems.map((item, index) => (
            <article className="resource-card" key={item.resource_id}>
              <div className={`resource-art ${['violet', 'orange', 'blue', 'teal'][index % 4]} ${subjectCoverClass(item.subject_name)}`}>
                <small>{item.type_name}</small>
              </div>
              <div className="resource-card-body">
                <div className="card-meta"><span>{item.subject_name}</span><span>{item.level_name || 'Level not specified'}</span></div>
                <h3>{item.title}</h3>
                <p>{item.description || 'An approved learning resource from the LearnVault library.'}</p>
                <div className="resource-foot">
                  <span className="instructor">{item.instructor || 'LearnVault resource'}</span>
                  <button className="icon-button" aria-label={`Open ${item.title}`} onClick={() => onOpenResource(item)}>↗</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !error && <div className="results-line">Showing <strong>{filteredItems.length} {isPreview ? 'sample previews' : 'approved resources'}</strong></div>}
    </>
  );
}

type PublicSubjectsPageProps = {
  onExploreSubject: (subject: string) => void;
};

export function PublicSubjectsPage({ onExploreSubject }: PublicSubjectsPageProps) {
  const [subjects, setSubjects] = useState<PublicSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPublicItems<PublicSubject>('subjects')
      .then(items => { if (active) setSubjects(items); })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load subjects.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const isPreview = subjects.length === 0;
  const displayedSubjects: PublicSubject[] = isPreview
    ? featuredSubjects.map((subject, index) => ({
      subject_id: -(index + 1),
      subject_name: subject.name,
      description: 'Sample subject for previewing the LearnVault library.',
    }))
    : subjects;

  return (
    <section className="public-section-page">
      <div className="public-page-heading">
        <span className="home-eyebrow">FIND YOUR LEARNING PATH</span>
        <h1>Browse subjects</h1>
        <p>Explore active subjects and find approved materials for your next step.</p>
      </div>
      {loading ? (
        <p className="home-message" role="status">Loading subjects…</p>
      ) : error ? (
        <div className="home-message home-message-error" role="alert">
          <span>{error}</span>
          <button className="home-text-link" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }}>Try again</button>
        </div>
      ) : (
        <>
          {isPreview && <p className="home-preview-note">Example subjects are shown for preview. Add active subjects from the admin portal to replace them.</p>}
          <div className="subject-directory">
            {displayedSubjects.map(subject => (
              <button className="subject-directory-card" key={subject.subject_id} onClick={() => onExploreSubject(subject.subject_name)}>
                <span className={`subject-directory-cover ${subjectCoverClass(subject.subject_name)}`} aria-hidden="true" />
                <span className={`stat-icon ${subjectTone(subject.subject_name)}`}>{subjectSymbol(subject.subject_name)}</span>
                <strong>{subject.subject_name}</strong>
                <span>{subject.description || 'Explore approved learning materials in this subject.'}</span>
                <small>View resources →</small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

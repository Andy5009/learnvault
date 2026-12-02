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
  { name: 'Business Studies', symbol: '▦', tone: 'teal' },
  { name: 'Graphic Design', symbol: '◈', tone: 'orange' },
  { name: 'Information Technology', symbol: '⌘', tone: 'blue' },
];

const previewResources: PublicResource[] = [
  { resource_id: -1, title: 'Java Basics for Beginners', subject_name: 'Programming', level_name: 'Beginner', type_name: 'PDF', description: 'Learn the fundamentals of Java with clear examples and practical exercises.', instructor: 'LearnVault', files: [] },
  { resource_id: -2, title: 'Calculus Study Guide', subject_name: 'Mathematics', level_name: 'Intermediate', type_name: 'HTML lesson', description: 'Step-by-step explanations to practise derivatives and solutions.', instructor: 'LearnVault', files: [] },
  { resource_id: -3, title: 'Starting a Small Business', subject_name: 'Business Studies', level_name: 'Beginner', type_name: 'PDF', description: 'Explore planning, budgeting and the basics of running a small business.', instructor: 'LearnVault', files: [] },
  { resource_id: -4, title: 'Design Principles for Beginners', subject_name: 'Graphic Design', level_name: 'Beginner', type_name: 'HTML lesson', description: 'Learn about layout, contrast, colour and clear visual communication.', instructor: 'LearnVault', files: [] },
  { resource_id: -5, title: 'Computer Hardware Essentials', subject_name: 'Information Technology', level_name: 'Intermediate', type_name: 'Video', description: 'An introduction to computer components and how they work together.', instructor: 'LearnVault', files: [] },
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
  isAuthenticated: boolean;
  onRequireLogin: () => void;
};

export function PublicResourcesPage({
  query,
  setQuery,
  subject,
  setSubject,
  level,
  setLevel,
  isAuthenticated,
  onRequireLogin,
}: PublicResourcesPageProps) {
  const [items, setItems] = useState<PublicResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [instructor, setInstructor] = useState('All instructors');
  const [resourceType, setResourceType] = useState('All types');
  const [selectedResource, setSelectedResource] = useState<PublicResource | null>(null);
  const [fileMessage, setFileMessage] = useState('');
  const [downloadingFile, setDownloadingFile] = useState<number | null>(null);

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
  const instructors = [...new Set(displayedItems.flatMap(item => item.instructor ? [item.instructor] : []))].sort();
  const types = [...new Set(displayedItems.map(item => item.type_name).filter(Boolean))].sort();
  const filteredItems = displayedItems.filter(item =>
    (subject === 'All subjects' || item.subject_name === subject)
    && (level === 'All levels' || item.level_name === level)
    && (instructor === 'All instructors' || item.instructor === instructor)
    && (resourceType === 'All types' || item.type_name === resourceType)
    && item.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const viewFile = (resource: PublicResource, file: NonNullable<PublicResource['files']>[number]) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    const tab = window.open(`/api/resources/${resource.resource_id}/files/${file.file_id}/view`, '_blank');
    if (tab) tab.opener = null;
    else setFileMessage('Your browser blocked the resource preview. Allow pop-ups and try again.');
  };

  const downloadFile = async (resource: PublicResource, file: NonNullable<PublicResource['files']>[number]) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!resource.can_download) {
      setFileMessage('Downloads are not permitted for this resource. You can still view it online.');
      return;
    }
    setDownloadingFile(file.file_id);
    setFileMessage('');
    try {
      const response = await fetch(`/api/resources/${resource.resource_id}/files/${file.file_id}`, { cache: 'no-store' });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        setFileMessage(result.error ?? 'This resource could not be downloaded.');
        return;
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      const disposition = response.headers.get('content-disposition');
      const filename = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? file.file_name;
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setFileMessage('Unable to reach the download service. Please try again.');
    } finally {
      setDownloadingFile(null);
    }
  };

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
        <select aria-label="Filter by instructor" value={instructor} onChange={event => setInstructor(event.target.value)}>
          <option>All instructors</option>
          {instructors.map(name => <option key={name}>{name}</option>)}
        </select>
        <select aria-label="Filter by resource type" value={resourceType} onChange={event => setResourceType(event.target.value)}>
          <option>All types</option>
          {types.map(name => <option key={name}>{name}</option>)}
        </select>
        <button className="outline-button compact" onClick={() => { setQuery(''); setSubject('All subjects'); setLevel('All levels'); setInstructor('All instructors'); setResourceType('All types'); }}>Reset filters</button>
      </div>
      {!loading && isPreview && <p className="home-preview-note">{error ? 'Live resources are unavailable. Clearly labelled sample listings are shown below.' : 'Sample resources are shown for preview only; published library content will replace them.'}</p>}
      {loading && <p className="home-message" role="status">Loading approved resources…</p>}
      {!loading && error && <div className="home-message home-message-error" role="alert"><span>{error}</span><button className="home-text-link" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }}>Try again</button></div>}
      {!loading && filteredItems.length === 0 ? (
        <div className="empty-state"><span>⌕</span><h3>{isPreview ? 'No sample resources match this filter' : 'No approved resources found'}</h3><p>Try a different search or subject.</p></div>
      ) : !loading ? (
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
                  <button className="icon-button" aria-label={`Open ${item.title}`} onClick={() => { setSelectedResource(item); setFileMessage(''); }}>↗</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {!loading && !error && <div className="results-line">Showing <strong>{filteredItems.length} {isPreview ? 'sample previews' : 'approved resources'}</strong></div>}
      {selectedResource && <div className="modal-backdrop" role="presentation" onClick={() => setSelectedResource(null)}>
        <section className="resource-modal" role="dialog" aria-modal="true" aria-labelledby="public-resource-title" onClick={event => event.stopPropagation()}>
          <button className="modal-close" aria-label="Close resource details" onClick={() => setSelectedResource(null)}>×</button>
          <span className="section-kicker">{selectedResource.type_name}</span>
          <h2 id="public-resource-title">{selectedResource.title}</h2>
          <p>{selectedResource.description || 'An approved learning resource from the LearnVault library.'}</p>
          <div className="card-meta"><span>{selectedResource.subject_name}</span><span>{selectedResource.level_name || 'Level not specified'}</span></div>
          <p>Instructor: {selectedResource.instructor || 'LearnVault resource'}</p>
          {selectedResource.files?.length ? <div className="public-resource-files">
            <strong>Learning materials</strong>
            {selectedResource.files.map(file => <div className="public-resource-file" key={file.file_id}>
              <span>{file.file_name} <small>{file.file_type}</small></span>
              <button className="outline-button compact" onClick={() => viewFile(selectedResource, file)}>View</button>
              {selectedResource.can_download
                ? <button className="primary-button compact" disabled={downloadingFile === file.file_id} onClick={() => void downloadFile(selectedResource, file)}>{downloadingFile === file.file_id ? 'Downloading…' : 'Download'}</button>
                : <span className="download-denied">Downloads not permitted</span>}
            </div>)}
          </div> : <p className="home-inline-note">{isPreview ? 'Sample listing only. An administrator must attach an approved PDF or HTML lesson before it can be viewed.' : 'No approved PDF or HTML file is attached to this resource yet.'}</p>}
          {fileMessage && <p className="home-message-error" role="alert">{fileMessage}</p>}
        </section>
      </div>}
    </>
  );
}

type PublicSubjectsPageProps = {
  onExploreSubject: (subject: string) => void;
};

export function PublicSubjectsPage({ onExploreSubject }: PublicSubjectsPageProps) {
  const [subjects, setSubjects] = useState<PublicSubject[]>([]);
  const [resources, setResources] = useState<PublicResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [resourceCountError, setResourceCountError] = useState(false);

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

  useEffect(() => {
    let active = true;
    fetchPublicItems<PublicResource>('resources')
      .then(items => { if (active) setResources(items); })
      .catch(() => { if (active) setResourceCountError(true); })
      .finally(() => { if (active) setResourcesLoading(false); });
    return () => { active = false; };
  }, []);

  const isPreview = subjects.length === 0;
  const displayedSubjects: PublicSubject[] = isPreview
    ? featuredSubjects.map((subject, index) => ({
      subject_id: -(index + 1),
      subject_name: subject.name,
      description: 'Sample subject for previewing the LearnVault library.',
    }))
    : subjects;
  const countItems = isPreview && resources.length === 0 && !resourcesLoading && !resourceCountError ? previewResources : resources;

  return (
    <section className="public-section-page">
      <div className="public-page-heading">
        <span className="home-eyebrow">FIND YOUR LEARNING PATH</span>
        <h1>Browse subjects</h1>
        <p>Explore active subjects and find approved materials for your next step.</p>
      </div>
      {loading ? <p className="home-message" role="status">Loading subjects…</p> : <>
        {error && <div className="home-message home-message-error" role="alert"><span>{error}</span><button className="home-text-link" onClick={() => { setLoading(true); setError(''); setRetry(value => value + 1); }}>Try again</button></div>}
        {isPreview && <p className="home-preview-note">{error ? 'Live subjects are unavailable. Clearly labelled sample categories are shown below.' : 'Example subjects are shown for preview. Add active subjects from the admin portal to replace them.'}</p>}
        <div className="subject-directory">
          {displayedSubjects.map(subject => (
            <button className="subject-directory-card" key={subject.subject_id} onClick={() => onExploreSubject(subject.subject_name)}>
              <span className={`subject-directory-cover ${subjectCoverClass(subject.subject_name)}`} aria-hidden="true" />
              <span className={`stat-icon ${subjectTone(subject.subject_name)}`}>{subjectSymbol(subject.subject_name)}</span>
              <strong>{subject.subject_name}</strong>
              <span>{subject.description || 'Explore approved learning materials in this subject.'}</span>
              <small className="subject-resource-count">{resourcesLoading ? 'Counting resources…' : resourceCountError ? 'Resource count unavailable' : `${countItems.filter(item => item.subject_id === subject.subject_id || item.subject_name.toLowerCase() === subject.subject_name.toLowerCase()).length} ${isPreview && resources.length === 0 ? 'sample resources' : 'resources'}`}</small>
              <small>View resources →</small>
            </button>
          ))}
        </div>
      </>}
    </section>
  );
}

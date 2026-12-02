'use client';

import { useEffect, useState } from 'react';
import { IconChart, IconUsers } from '../ui/icons';

type CatalogKind = 'subjects' | 'skill-levels' | 'resource-types';
type CatalogRecord = {
  subject_id?: number;
  subject_name?: string;
  skill_level_id?: number;
  level_name?: string;
  resource_type_id?: number;
  type_name?: string;
  description: string | null;
  allow_download?: boolean;
  is_active: boolean;
};
type ResourceFile = {
  file_id: number;
  file_name: string;
  file_type: string;
  file_size: number;
};
type ManagedResource = {
  resource_id: number;
  title: string;
  subject_id: number;
  subject_name: string;
  skill_level_id: number | null;
  level_name: string | null;
  resource_type_id: number;
  type_name: string;
  instructor: string | null;
  description: string | null;
  status: 'draft' | 'pending' | 'approved' | 'archived';
  allow_download?: boolean;
  allow_download_override?: boolean | null;
  files: ResourceFile[];
  updated_at: string;
};
type VideoRecord = {
  video_id: number;
  subject_id: number;
  subject_name: string;
  skill_level_id: number | null;
  level_name: string | null;
  title: string;
  instructor: string | null;
  description: string | null;
  video_url?: string;
  video_source: 'trusted_link' | 'uploaded_file';
  status: 'draft' | 'pending' | 'approved' | 'archived';
  updated_at: string;
};
type ApiResult<T> = T & { error?: string };

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { cache: 'no-store', ...options });
  const result = await response.json() as ApiResult<T>;
  if (!response.ok) {
    throw new Error(result.error ?? 'The request could not be completed.');
  }
  return result;
}

function jsonOptions(method: 'POST' | 'PATCH', body: unknown): RequestInit {
  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function catalogId(item: CatalogRecord) {
  const id = item.subject_id ?? item.skill_level_id ?? item.resource_type_id;
  if (id === undefined) throw new Error('The catalog service returned an item without an ID.');
  return id;
}

function catalogName(item: CatalogRecord, kind: CatalogKind) {
  const name = kind === 'subjects'
    ? item.subject_name
    : kind === 'skill-levels'
      ? item.level_name
      : item.type_name;
  if (!name) throw new Error('The catalog service returned an item without a name.');
  return name;
}

function catalogNameField(kind: CatalogKind) {
  return kind === 'subjects' ? 'subject_name' : kind === 'skill-levels' ? 'level_name' : 'type_name';
}

function catalogTitle(kind: CatalogKind) {
  return kind === 'subjects' ? 'Subjects' : kind === 'skill-levels' ? 'Skill levels' : 'Resource types';
}

function catalogDescription(kind: CatalogKind) {
  if (kind === 'resource-types') {
    return 'Maintain document and video labels, such as PDF, HTML, MP4, or WebM. Active labels are available when adding learning resources.';
  }
  return '';
}

function ErrorMessage({ children }: { children: string }) {
  return <p className="admin-error" role="alert">{children}</p>;
}

export function AdminDashboard({
  accountName,
  onNavigate,
}: {
  accountName: string;
  onNavigate: (page: string) => void;
}) {
  const [stats, setStats] = useState<{ active_resources: number; active_learners: number; active_subjects: number } | null>(null);
  const [subjects, setSubjects] = useState<{ subject_id: number; subject_name: string; resource_count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{
      stats: { active_resources: number; active_learners: number; active_subjects: number };
      resources_by_subject: { subject_id: number; subject_name: string; resource_count: number }[];
    }>('/api/admin/dashboard')
      .then(result => {
        if (active) {
          setStats(result.stats);
          setSubjects(result.resources_by_subject);
        }
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load dashboard data.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const maxCount = Math.max(1, ...subjects.map(subject => subject.resource_count));
  return <div className="admin-dashboard">
    <div className="admin-page-toolbar dashboard-actionbar">
      <p className="admin-muted">Welcome back, {accountName}. Here’s the latest overview of your learning portal.</p>
      <button className="primary-button" onClick={() => onNavigate('Manage resources')}><span>＋</span> Add learning resource</button>
    </div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <div className="dashboard-stat-grid">
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-tone-gold"><IconChart /></span>
        <span className="dashboard-stat-label">Active resources</span>
        <strong>{loading || !stats ? '—' : stats.active_resources}</strong>
        <small>Approved and available to learners</small>
      </article>
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-tone-green"><IconUsers /></span>
        <span className="dashboard-stat-label">Active learners</span>
        <strong>{loading || !stats ? '—' : stats.active_learners}</strong>
        <small>Active student accounts</small>
      </article>
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-tone-violet">◈</span>
        <span className="dashboard-stat-label">Active subjects</span>
        <strong>{loading || !stats ? '—' : stats.active_subjects}</strong>
        <small>Subjects with active listings</small>
      </article>
    </div>
    <div className="dashboard-main-grid">
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <div><h2>Approved resources by subject</h2><p>Counts from the current database records</p></div>
          <button className="text-link" onClick={() => onNavigate('Reports')}>View reports →</button>
        </div>
        {loading ? <p className="admin-muted" role="status">Loading subject totals…</p>
          : subjects.length === 0 ? <div className="admin-empty"><strong>No active subjects yet</strong><span>Add a subject to start organizing your learning resources.</span><button className="text-link" onClick={() => onNavigate('Categories')}>Manage subjects →</button></div>
            : <div className="subject-bars">{subjects.map(subject => (
              <div className="subject-bar-row" key={subject.subject_id}>
                <span>{subject.subject_name}</span>
                <div className="subject-bar-track"><span style={{ width: `${(subject.resource_count / maxCount) * 100}%` }} /></div>
                <strong>{subject.resource_count}</strong>
              </div>
            ))}</div>}
      </section>
      <section className="dashboard-panel dashboard-shortcuts-panel">
        <div className="dashboard-panel-heading">
          <div><h2>Quick actions</h2><p>Common portal management tasks</p></div>
        </div>
        <div className="dashboard-quick-links" aria-label="Administration shortcuts">
          {[
            ['Manage learners & admins', 'Users', '♙'],
            ['Subjects & skill levels', 'Categories', '◈'],
            ['Learning resources', 'Manage resources', '▤'],
            ['Video lessons', 'Manage videos', '▷'],
          ].map(([label, page, icon]) => <button key={page} onClick={() => onNavigate(page)}><span className="quick-link-icon" aria-hidden="true">{icon}</span><span>{label}</span><span className="quick-link-arrow" aria-hidden="true">→</span></button>)}
        </div>
      </section>
    </div>
  </div>;
}

export function CatalogManager({
  kinds,
  notify,
}: {
  kinds: CatalogKind[];
  notify: (message: string) => void;
}) {
  const [kind, setKind] = useState<CatalogKind>(kinds[0]);
  const [items, setItems] = useState<CatalogRecord[]>([]);
  const [loadedKind, setLoadedKind] = useState<CatalogKind | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<CatalogRecord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [allowDownload, setAllowDownload] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ items: CatalogRecord[] }>(`/api/${kind}`)
      .then(result => {
        if (active) {
          setItems(result.items);
          setError('');
        }
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : `Unable to load ${catalogTitle(kind).toLowerCase()}.`);
      })
      .finally(() => { if (active) setLoadedKind(kind); });
    return () => { active = false; };
  }, [kind]);
  const loading = loadedKind !== kind;

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setAllowDownload(false);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (item: CatalogRecord) => {
    setEditing(item);
    setName(catalogName(item, kind));
    setDescription(item.description ?? '');
    setAllowDownload(item.allow_download ?? false);
    setFormError('');
    setShowForm(true);
  };

  const saveItem = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    const body: Record<string, unknown> = {
      [catalogNameField(kind)]: name.trim(),
      description: description.trim() || null,
    };
    if (kind === 'subjects') body.allow_download = allowDownload;

    try {
      const path = editing ? `/api/${kind}/${catalogId(editing)}` : `/api/${kind}`;
      const result = await apiRequest<{ item: CatalogRecord }>(path, jsonOptions(editing ? 'PATCH' : 'POST', body));
      setItems(current => editing
        ? current.map(item => catalogId(item) === catalogId(result.item) ? result.item : item)
        : [...current, result.item].sort((a, b) => catalogName(a, kind).localeCompare(catalogName(b, kind))));
      setShowForm(false);
      notify(`${catalogTitle(kind).slice(0, -1)} ${editing ? 'updated' : 'created'}.`);
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Unable to save this item.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: CatalogRecord) => {
    setError('');
    try {
      const result = await apiRequest<{ item: CatalogRecord }>(
        `/api/${kind}/${catalogId(item)}`,
        jsonOptions('PATCH', { is_active: !item.is_active }),
      );
      setItems(current => current.map(existing => catalogId(existing) === catalogId(item) ? result.item : existing));
      notify(`${catalogName(item, kind)} ${item.is_active ? 'deactivated' : 'reactivated'}. Referenced records remain intact.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update this item.');
    }
  };

  return <div className="admin-page-stack">
    <div className="admin-page-toolbar">
      {kinds.length > 1 && <div className="admin-tabs" role="tablist" aria-label="Catalog type">
        {kinds.map(option => <button key={option} role="tab" aria-selected={kind === option} className={kind === option ? 'selected' : ''} onClick={() => setKind(option)}>{catalogTitle(option)}</button>)}
      </div>}
      {kinds.length === 1 && <p className="admin-muted catalog-description">{catalogDescription(kind)}</p>}
      <button className="primary-button" onClick={openNew}><span>＋</span> Add {catalogTitle(kind).slice(0, -1).toLowerCase()}</button>
    </div>
    {error && loadedKind === kind && <ErrorMessage>{error}</ErrorMessage>}
    <section className="admin-table-card">
      {loading ? <p className="admin-muted" role="status">Loading {catalogTitle(kind).toLowerCase()}…</p>
        : items.length === 0 ? <div className="admin-empty"><strong>No {catalogTitle(kind).toLowerCase()} yet</strong><span>{kind === 'resource-types' ? 'Add document or video labels to make them available in learning resource forms.' : 'Add one to start organizing learning content.'}</span><button className="primary-button" onClick={openNew}>＋ Add first {catalogTitle(kind).slice(0, -1).toLowerCase()}</button></div>
          : <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>{kind === 'resource-types' ? 'Type label' : 'Name'}</th><th>Description</th>{kind === 'subjects' && <th>Default downloads</th>}<th>Status</th><th>Actions</th></tr></thead><tbody>
            {items.map(item => <tr key={catalogId(item)}>
              <td><strong>{catalogName(item, kind)}</strong></td>
              <td>{item.description || '—'}</td>
              {kind === 'subjects' && <td>{item.allow_download ? 'Allowed' : 'Blocked'}</td>}
              <td><span className={`admin-status ${item.is_active ? 'is-active' : 'is-inactive'}`}>{item.is_active ? 'Active' : 'Inactive'}</span></td>
              <td><div className="admin-row-actions"><button className="outline-button compact" onClick={() => openEdit(item)}>Edit</button><button className="admin-text-button" onClick={() => void toggleActive(item)}>{item.is_active ? 'Deactivate' : 'Reactivate'}</button></div></td>
            </tr>)}
          </tbody></table></div>}
    </section>
    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}>
      <section className="resource-modal admin-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-form-title" onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={() => setShowForm(false)} aria-label="Close">×</button>
        <span className="section-kicker">PORTAL SETTINGS</span>
        <h2 id="catalog-form-title">{editing ? 'Edit' : 'Add'} {catalogTitle(kind).slice(0, -1).toLowerCase()}</h2>
        <form onSubmit={saveItem}>
          <label>{kind === 'subjects' ? 'Subject name' : kind === 'skill-levels' ? 'Skill level name' : 'Resource type label'}<input value={name} onChange={event => setName(event.target.value)} required maxLength={kind === 'subjects' ? 100 : 50} placeholder={kind === 'resource-types' ? 'e.g. PDF, HTML, MP4, or WebM' : undefined}/></label>
          <label>Description{kind === 'resource-types' && <small>Optionally note whether this label is for a document format or video format.</small>}<textarea value={description} onChange={event => setDescription(event.target.value)} rows={3} maxLength={65535}/></label>
          {kind === 'subjects' && <label className="admin-checkbox"><input type="checkbox" checked={allowDownload} onChange={event => setAllowDownload(event.target.checked)}/> Allow downloads by default for this subject</label>}
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          <div className="modal-actions"><button type="button" className="outline-button" disabled={saving} onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}

export function ResourceManager({ notify }: { notify: (message: string) => void }) {
  const [resources, setResources] = useState<ManagedResource[]>([]);
  const [subjects, setSubjects] = useState<CatalogRecord[]>([]);
  const [levels, setLevels] = useState<CatalogRecord[]>([]);
  const [types, setTypes] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterDraft, setFilterDraft] = useState({ title: '', resourceType: '', subject: '', status: '' });
  const [appliedFilters, setAppliedFilters] = useState({ title: '', resourceType: '', subject: '', status: '' });
  const [editing, setEditing] = useState<ManagedResource | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '',
    instructor: '',
    description: '',
    subject_id: '',
    skill_level_id: '',
    resource_type_id: '',
    status: 'draft',
    downloadOverride: 'inherit',
  });

  const reload = async () => {
    const result = await apiRequest<{ items: ManagedResource[] }>('/api/resources');
    setResources(result.items);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ items: ManagedResource[] }>('/api/resources'),
      apiRequest<{ items: CatalogRecord[] }>('/api/subjects'),
      apiRequest<{ items: CatalogRecord[] }>('/api/skill-levels'),
      apiRequest<{ items: CatalogRecord[] }>('/api/resource-types'),
    ])
      .then(([resourceResult, subjectResult, levelResult, typeResult]) => {
        if (!active) return;
        setResources(resourceResult.items);
        setSubjects(subjectResult.items);
        setLevels(levelResult.items);
        setTypes(typeResult.items);
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load learning resources.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      instructor: '',
      description: '',
      subject_id: String(subjects.find(item => item.is_active)?.subject_id ?? ''),
      skill_level_id: '',
      resource_type_id: String(types.find(item => item.is_active)?.resource_type_id ?? ''),
      status: 'draft',
      downloadOverride: 'inherit',
    });
    setFile(null);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (resource: ManagedResource) => {
    setEditing(resource);
    setForm({
      title: resource.title,
      instructor: resource.instructor ?? '',
      description: resource.description ?? '',
      subject_id: String(resource.subject_id),
      skill_level_id: resource.skill_level_id ? String(resource.skill_level_id) : '',
      resource_type_id: String(resource.resource_type_id),
      status: resource.status,
      downloadOverride: resource.allow_download_override === null || resource.allow_download_override === undefined
        ? 'inherit'
        : String(resource.allow_download_override),
    });
    setFile(null);
    setFormError('');
    setShowForm(true);
  };

  const saveResource = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    let savedId: number | null = null;
    const body = {
      title: form.title.trim(),
      instructor: form.instructor.trim() || null,
      description: form.description.trim() || null,
      subject_id: Number(form.subject_id),
      skill_level_id: form.skill_level_id ? Number(form.skill_level_id) : null,
      resource_type_id: Number(form.resource_type_id),
      status: form.status,
      allow_download_override: form.downloadOverride === 'inherit'
        ? null
        : form.downloadOverride === 'true',
    };

    try {
      if (editing) {
        await apiRequest(`/api/resources/${editing.resource_id}`, jsonOptions('PATCH', body));
        savedId = editing.resource_id;
      } else {
        const result = await apiRequest<{ resource_id: number }>('/api/resources', jsonOptions('POST', body));
        savedId = result.resource_id;
      }

      if (file && savedId !== null) {
        const formData = new FormData();
        formData.append('file', file);
        try {
          await apiRequest(`/api/resources/${savedId}/files`, { method: 'POST', body: formData });
        } catch (reason) {
          await reload().catch(() => undefined);
          throw new Error(`The resource was saved, but its file could not be uploaded: ${reason instanceof Error ? reason.message : 'upload failed'}`);
        }
      }

      await reload();
      setShowForm(false);
      notify(editing ? 'Learning resource updated.' : 'Learning resource created.');
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Unable to save this learning resource.');
    } finally {
      setSaving(false);
    }
  };

  const visibleResources = resources.filter(resource =>
    resource.title.toLowerCase().includes(appliedFilters.title.trim().toLowerCase())
    && (!appliedFilters.resourceType || String(resource.resource_type_id) === appliedFilters.resourceType)
    && (!appliedFilters.subject || String(resource.subject_id) === appliedFilters.subject)
    && (!appliedFilters.status || resource.status === appliedFilters.status),
  );
  const activeSubjects = subjects.filter(item => item.is_active || String(item.subject_id) === form.subject_id);
  const activeLevels = levels.filter(item => item.is_active || String(item.skill_level_id) === form.skill_level_id);
  const activeTypes = types.filter(item => item.is_active || String(item.resource_type_id) === form.resource_type_id);

  return <div className="admin-page-stack">
    <div className="admin-page-toolbar resource-page-toolbar">
      <p className="admin-muted">Manage learning content, review publication status, and update resource details.</p>
      <button className="primary-button" onClick={openNew}><span>＋</span> Add resource</button>
    </div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="dashboard-panel resource-filter-panel">
      <form className="resource-filter-form" onSubmit={event => { event.preventDefault(); setAppliedFilters(filterDraft); }}>
        <label>Title
          <input value={filterDraft.title} onChange={event => setFilterDraft({ ...filterDraft, title: event.target.value })} placeholder="Search by title"/>
        </label>
        <label>Resource type
          <select value={filterDraft.resourceType} onChange={event => setFilterDraft({ ...filterDraft, resourceType: event.target.value })}>
            <option value="">All types</option>
            {types.map(item => <option key={item.resource_type_id} value={item.resource_type_id}>{item.type_name}</option>)}
          </select>
        </label>
        <label>Subject
          <select value={filterDraft.subject} onChange={event => setFilterDraft({ ...filterDraft, subject: event.target.value })}>
            <option value="">All subjects</option>
            {subjects.map(item => <option key={item.subject_id} value={item.subject_id}>{item.subject_name}</option>)}
          </select>
        </label>
        <label>Status
          <select value={filterDraft.status} onChange={event => setFilterDraft({ ...filterDraft, status: event.target.value })}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="archived">Archived</option>
          </select>
        </label>
        <div className="resource-filter-actions">
          <button type="submit" className="primary-button">Filter resources</button>
          <button type="button" className="outline-button" onClick={() => {
            const emptyFilters = { title: '', resourceType: '', subject: '', status: '' };
            setFilterDraft(emptyFilters);
            setAppliedFilters(emptyFilters);
          }}>Reset</button>
        </div>
      </form>
    </section>
    {!loading && <div className="resource-results-line">
      <span>Showing {visibleResources.length} of {resources.length} resources</span>
    </div>}
    <section className="admin-table-card">
      {loading ? <div className="resource-loading-state" role="status"><span className="resource-loading-spinner" aria-hidden="true"/>Loading resources…</div>
        : error ? <div className="admin-empty"><strong>Resource list unavailable</strong><span>Review the error above, then reload the page to try again.</span></div>
          : visibleResources.length === 0 ? <div className="admin-empty"><strong>No learning resources found</strong><span>{resources.length ? 'Try adjusting your filters.' : 'Add a resource to start building your learning library.'}</span>{resources.length === 0 && <button className="primary-button" onClick={openNew}>＋ Add first resource</button>}</div>
          : <div className="admin-table-scroll"><table className="admin-table resource-admin-table"><thead><tr><th>Title</th><th>Resource type</th><th>Subject</th><th>Instructor</th><th>Status</th><th>Files</th><th>Updated</th><th>Operations</th></tr></thead><tbody>
            {visibleResources.map(resource => <tr key={resource.resource_id}>
              <td><strong className="resource-title-cell">{resource.title}</strong></td>
              <td>{resource.type_name}</td>
              <td>{resource.subject_name}</td>
              <td>{resource.instructor || '—'}</td>
              <td><span className={`admin-status status-${resource.status}`}>{resource.status}</span></td>
              <td>{resource.files.length} {resource.files.length === 1 ? 'file' : 'files'}</td>
              <td>{resource.updated_at ? new Date(resource.updated_at).toLocaleDateString() : '—'}</td>
              <td><button className="outline-button compact" onClick={() => openEdit(resource)}>Edit</button></td>
            </tr>)}
          </tbody></table></div>}
    </section>
    {showForm && <div className="modal-backdrop" onClick={() => !saving && setShowForm(false)}>
      <section className="resource-modal admin-modal admin-wide-modal" role="dialog" aria-modal="true" aria-labelledby="resource-form-title" onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={() => !saving && setShowForm(false)} aria-label="Close">×</button>
        <span className="section-kicker">LEARNING LIBRARY</span>
        <h2 id="resource-form-title">{editing ? 'Edit learning resource' : 'Add learning resource'}</h2>
        <p>Choose its subject, type, status, and optional PDF or HTML file.</p>
        <form onSubmit={saveResource}>
          <label>Title<input required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })}/></label>
          <div className="admin-form-grid">
            <label>Instructor<input maxLength={150} value={form.instructor} onChange={event => setForm({ ...form, instructor: event.target.value })}/></label>
            <label>Subject
              <select required value={form.subject_id} onChange={event => setForm({ ...form, subject_id: event.target.value })}>
                <option value="">Select a subject</option>
                {activeSubjects.map(item => <option key={item.subject_id} value={item.subject_id}>{item.subject_name}{item.is_active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>
            <label>Skill level
              <select value={form.skill_level_id} onChange={event => setForm({ ...form, skill_level_id: event.target.value })}>
                <option value="">Not specified</option>
                {activeLevels.map(item => <option key={item.skill_level_id} value={item.skill_level_id}>{item.level_name}{item.is_active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>
            <label>Resource type
              <select required value={form.resource_type_id} onChange={event => setForm({ ...form, resource_type_id: event.target.value })}>
                <option value="">Select a type</option>
                {activeTypes.map(item => <option key={item.resource_type_id} value={item.resource_type_id}>{item.type_name}{item.is_active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>
            <label>Status
              <select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>
                <option value="draft">Draft</option><option value="pending">Pending review</option><option value="approved">Approved</option><option value="archived">Archived</option>
              </select>
            </label>
            <label>Download permission
              <select value={form.downloadOverride} onChange={event => setForm({ ...form, downloadOverride: event.target.value })}>
                <option value="inherit">Use subject default</option><option value="true">Allow downloads</option><option value="false">Block downloads</option>
              </select>
            </label>
          </div>
          <label>Description<textarea rows={4} maxLength={65535} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })}/></label>
          <label>Attach PDF or HTML file<input type="file" accept=".pdf,.html,.htm,application/pdf,text/html" onChange={event => setFile(event.target.files?.[0] ?? null)}/><small>PDF and HTML only. The server enforces the configured upload-size limit (25 MiB by default).</small></label>
          {editing?.files.length ? <p className="admin-muted">Attached: {editing.files.map(existing => existing.file_name).join(', ')}</p> : null}
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          <div className="modal-actions"><button type="button" className="outline-button" disabled={saving} onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create resource'}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}

export function VideoManager({ notify }: { notify: (message: string) => void }) {
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [subjects, setSubjects] = useState<CatalogRecord[]>([]);
  const [levels, setLevels] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<VideoRecord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '',
    subject_id: '',
    skill_level_id: '',
    instructor: '',
    description: '',
    video_url: '',
    status: 'draft',
  });

  const reload = async () => {
    const result = await apiRequest<{ items: VideoRecord[] }>('/api/videos');
    setVideos(result.items);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ items: VideoRecord[] }>('/api/videos'),
      apiRequest<{ items: CatalogRecord[] }>('/api/subjects'),
      apiRequest<{ items: CatalogRecord[] }>('/api/skill-levels'),
    ])
      .then(([videoResult, subjectResult, levelResult]) => {
        if (!active) return;
        setVideos(videoResult.items);
        setSubjects(subjectResult.items);
        setLevels(levelResult.items);
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load video lessons.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      subject_id: String(subjects.find(item => item.is_active)?.subject_id ?? ''),
      skill_level_id: '',
      instructor: '',
      description: '',
      video_url: '',
      status: 'draft',
    });
    setFile(null);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (video: VideoRecord) => {
    setEditing(video);
    setForm({
      title: video.title,
      subject_id: String(video.subject_id),
      skill_level_id: video.skill_level_id ? String(video.skill_level_id) : '',
      instructor: video.instructor ?? '',
      description: video.description ?? '',
      video_url: video.video_url ?? '',
      status: video.status,
    });
    setFile(null);
    setFormError('');
    setShowForm(true);
  };

  const saveVideo = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    let savedId: number | null = null;
    const body: Record<string, unknown> = {
      title: form.title.trim(),
      subject_id: Number(form.subject_id),
      skill_level_id: form.skill_level_id ? Number(form.skill_level_id) : null,
      instructor: form.instructor.trim() || null,
      description: form.description.trim() || null,
      status: form.status,
    };
    if (form.video_url.trim()) body.video_url = form.video_url.trim();
    if (!editing && !form.video_url.trim()) {
      setFormError('Enter an HTTPS video link first. You can optionally replace it with an uploaded video file.');
      setSaving(false);
      return;
    }

    try {
      if (editing) {
        await apiRequest(`/api/videos/${editing.video_id}`, jsonOptions('PATCH', body));
        savedId = editing.video_id;
      } else {
        const result = await apiRequest<{ video_id: number }>('/api/videos', jsonOptions('POST', body));
        savedId = result.video_id;
      }
      if (file && savedId !== null) {
        const formData = new FormData();
        formData.append('file', file);
        try {
          await apiRequest(`/api/videos/${savedId}/file`, { method: 'POST', body: formData });
        } catch (reason) {
          await reload().catch(() => undefined);
          throw new Error(`The video record was saved, but its file could not be uploaded: ${reason instanceof Error ? reason.message : 'upload failed'}`);
        }
      }
      await reload();
      setShowForm(false);
      notify(editing ? 'Video lesson updated.' : 'Video lesson created.');
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Unable to save this video lesson.');
    } finally {
      setSaving(false);
    }
  };

  const activeSubjects = subjects.filter(item => item.is_active || String(item.subject_id) === form.subject_id);
  const activeLevels = levels.filter(item => item.is_active || String(item.skill_level_id) === form.skill_level_id);

  return <div className="admin-page-stack">
    <div className="admin-page-toolbar"><p className="admin-muted">Manage tutorial and presentation videos for learners.</p><button className="primary-button" onClick={openNew}>＋ Add video</button></div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <section className="admin-table-card">
      {loading ? <p className="admin-muted" role="status">Loading video lessons…</p>
        : videos.length === 0 ? <div className="admin-empty"><strong>No video lessons yet</strong><span>Add a trusted HTTPS link or upload an approved video file.</span></div>
          : <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Video</th><th>Subject</th><th>Source</th><th>Status</th><th>Updated</th><th/></tr></thead><tbody>
            {videos.map(video => <tr key={video.video_id}>
              <td><strong>{video.title}</strong><small>{video.instructor || 'Instructor not set'}</small></td>
              <td>{video.subject_name}</td>
              <td>{video.video_source === 'uploaded_file' ? 'Uploaded file' : 'Trusted link'}</td>
              <td><span className={`admin-status status-${video.status}`}>{video.status}</span></td>
              <td>{video.updated_at ? new Date(video.updated_at).toLocaleDateString() : '—'}</td>
              <td><button className="outline-button compact" onClick={() => openEdit(video)}>Edit</button></td>
            </tr>)}
          </tbody></table></div>}
    </section>
    {showForm && <div className="modal-backdrop" onClick={() => !saving && setShowForm(false)}>
      <section className="resource-modal admin-modal admin-wide-modal" role="dialog" aria-modal="true" aria-labelledby="video-form-title" onClick={event => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={() => !saving && setShowForm(false)} aria-label="Close">×</button>
        <span className="section-kicker">VIDEO LIBRARY</span>
        <h2 id="video-form-title">{editing ? 'Edit video lesson' : 'Add video lesson'}</h2>
        <p>Use a trusted HTTPS link, or optionally upload an MP4, WebM, or MOV file.</p>
        <form onSubmit={saveVideo}>
          <label>Title<input required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })}/></label>
          <div className="admin-form-grid">
            <label>Subject
              <select required value={form.subject_id} onChange={event => setForm({ ...form, subject_id: event.target.value })}>
                <option value="">Select a subject</option>{activeSubjects.map(item => <option key={item.subject_id} value={item.subject_id}>{item.subject_name}{item.is_active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>
            <label>Skill level
              <select value={form.skill_level_id} onChange={event => setForm({ ...form, skill_level_id: event.target.value })}>
                <option value="">Not specified</option>{activeLevels.map(item => <option key={item.skill_level_id} value={item.skill_level_id}>{item.level_name}{item.is_active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>
            <label>Instructor<input maxLength={150} value={form.instructor} onChange={event => setForm({ ...form, instructor: event.target.value })}/></label>
            <label>Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option value="draft">Draft</option><option value="pending">Pending review</option><option value="approved">Approved</option><option value="archived">Archived</option></select></label>
          </div>
          <label>Trusted HTTPS video link<input type="url" required={!editing} maxLength={1000} placeholder="https://…" value={form.video_url} onChange={event => setForm({ ...form, video_url: event.target.value })}/><small>Leave blank when editing an uploaded video file to keep the current file.</small></label>
          <label>Description<textarea rows={3} maxLength={65535} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })}/></label>
          <label>Optional video upload<input type="file" accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime" onChange={event => setFile(event.target.files?.[0] ?? null)}/><small>MP4, WebM, or MOV. Server limit is 100 MiB by default; uploading replaces the current source.</small></label>
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          <div className="modal-actions"><button type="button" className="outline-button" disabled={saving} onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create video'}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}

export function DownloadSettings({ notify }: { notify: (message: string) => void }) {
  const [subjects, setSubjects] = useState<CatalogRecord[]>([]);
  const [resources, setResources] = useState<ManagedResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingKey, setSavingKey] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ items: CatalogRecord[] }>('/api/subjects'),
      apiRequest<{ items: ManagedResource[] }>('/api/resources'),
    ])
      .then(([subjectResult, resourceResult]) => {
        if (!active) return;
        setSubjects(subjectResult.items);
        setResources(resourceResult.items);
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load download settings.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saveCategoryPermission = async (subject: CatalogRecord, allow_download: boolean) => {
    const id = subject.subject_id;
    if (!id) return;
    const key = `subject-${id}`;
    setSavingKey(key);
    setError('');
    try {
      const result = await apiRequest<{ item: CatalogRecord }>(
        `/api/subjects/${id}`,
        jsonOptions('PATCH', { allow_download }),
      );
      setSubjects(current => current.map(item => item.subject_id === id ? result.item : item));
      notify(`${subject.subject_name} download default updated.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update subject permission.');
    } finally {
      setSavingKey('');
    }
  };

  const saveResourcePermission = async (resource: ManagedResource, value: string) => {
    const override = value === 'inherit' ? null : value === 'true';
    const key = `resource-${resource.resource_id}`;
    setSavingKey(key);
    setError('');
    try {
      await apiRequest(`/api/resources/${resource.resource_id}`, jsonOptions('PATCH', { allow_download_override: override }));
      setResources(current => current.map(item => item.resource_id === resource.resource_id ? { ...item, allow_download_override: override } : item));
      notify(`${resource.title} download setting updated.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update resource permission.');
    } finally {
      setSavingKey('');
    }
  };

  return <div className="admin-page-stack">
    <p className="admin-page-intro">Set a default for each subject. An individual resource setting overrides its subject default.</p>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {loading ? <p className="admin-muted" role="status">Loading download settings…</p> : <>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h2>Subject defaults</h2><p>Changes apply where a resource has no explicit setting.</p></div></div>
        {subjects.length === 0 ? <div className="admin-empty"><strong>No subjects available</strong><span>Create a subject before configuring download permissions.</span></div>
          : <div className="permission-list">{subjects.map(subject => {
            const id = subject.subject_id;
            if (!id) return null;
            const key = `subject-${id}`;
            return <label className="permission-setting-row" key={id}>
              <span><strong>{subject.subject_name}</strong><small>{subject.is_active ? 'Active subject' : 'Inactive subject; retained for historical records'}</small></span>
              <span className="permission-control">{savingKey === key && <small role="status">Saving…</small>}<input type="checkbox" checked={Boolean(subject.allow_download)} disabled={savingKey !== ''} onChange={event => void saveCategoryPermission(subject, event.target.checked)} aria-label={`Allow downloads by default for ${subject.subject_name}`}/><b>{subject.allow_download ? 'Allowed' : 'Blocked'}</b></span>
            </label>;
          })}</div>}
      </section>
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h2>Resource overrides</h2><p>Choose inherit to use the subject default.</p></div></div>
        {resources.length === 0 ? <div className="admin-empty"><strong>No resources available</strong><span>Resource-level overrides will appear here.</span></div>
          : <div className="permission-list">{resources.map(resource => {
            const value = resource.allow_download_override === null || resource.allow_download_override === undefined
              ? 'inherit'
              : String(resource.allow_download_override);
            return <div className="permission-setting-row" key={resource.resource_id}>
              <span><strong>{resource.title}</strong><small>{resource.subject_name} · subject default {resource.allow_download ? 'allowed' : 'blocked'}</small></span>
              <label className="permission-select">Individual permission
                <select value={value} disabled={savingKey !== ''} onChange={event => void saveResourcePermission(resource, event.target.value)}>
                  <option value="inherit">Use subject default</option><option value="true">Allow downloads</option><option value="false">Block downloads</option>
                </select>
              </label>
            </div>;
          })}</div>}
      </section>
    </>}
  </div>;
}

type ResourceReportItem = {
  resource_id: number;
  title: string;
  instructor: string | null;
  status: string;
  updated_at: string;
  subject_id: number;
  subject_name: string;
  type_name: string;
};

export function ResourceReports() {
  const [subjects, setSubjects] = useState<CatalogRecord[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ResourceReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusTotals, setStatusTotals] = useState<Record<string, number>>({});
  const [loadedQuery, setLoadedQuery] = useState('');
  const [error, setError] = useState('');
  const pageSize = 25;

  useEffect(() => {
    let active = true;
    apiRequest<{ items: CatalogRecord[] }>('/api/subjects')
      .then(result => { if (active) setSubjects(result.items); })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load subjects for reports.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page) });
    if (subjectId) params.set('subject_id', subjectId);
    if (status) params.set('status', status);
    apiRequest<{
      items: ResourceReportItem[];
      total: number;
      status_totals: Record<string, number>;
    }>(`/api/admin/reports/resources?${params.toString()}`)
      .then(result => {
        if (!active) return;
        setItems(result.items);
        setTotal(result.total);
        setStatusTotals(result.status_totals);
        setError('');
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to generate this report.');
      })
      .finally(() => { if (active) setLoadedQuery(`${page}:${subjectId}:${status}`); });
    return () => { active = false; };
  }, [page, subjectId, status]);
  const queryKey = `${page}:${subjectId}:${status}`;
  const loading = loadedQuery !== queryKey;

  const exportCsv = () => {
    const rows = [
      ['Resource', 'Instructor', 'Subject', 'Type', 'Status', 'Updated'],
      ...items.map(item => [
        item.title,
        item.instructor ?? '',
        item.subject_name,
        item.type_name,
        item.status,
        item.updated_at,
      ]),
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'learnvault-resource-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="admin-page-stack">
    <section className="dashboard-panel report-filter-panel">
      <div className="dashboard-panel-heading"><div><h2>Resource report</h2><p>Filter stored learning resources by subject and status.</p></div><button className="outline-button compact" onClick={exportCsv} disabled={items.length === 0}>Export current page</button></div>
      <div className="report-filters">
        <label>Subject
          <select value={subjectId} onChange={event => { setSubjectId(event.target.value); setPage(1); }}>
            <option value="">All subjects</option>
            {subjects.map(subject => <option key={subject.subject_id} value={subject.subject_id}>{subject.subject_name}</option>)}
          </select>
        </label>
        <label>Status
          <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option><option value="draft">Draft</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="archived">Archived</option>
          </select>
        </label>
      </div>
    </section>
    {error && loadedQuery === queryKey && <ErrorMessage>{error}</ErrorMessage>}
    <div className="report-summary-grid">
      <article><span>Matching stored records</span><strong>{loading ? '—' : total}</strong></article>
      {['approved', 'pending', 'draft', 'archived'].map(key => <article key={key}><span>{key} in subject</span><strong>{loading ? '—' : statusTotals[key] ?? 0}</strong></article>)}
    </div>
    <section className="admin-table-card">
      {loading ? <p className="admin-muted" role="status">Generating report from stored records…</p>
        : items.length === 0 ? <div className="admin-empty"><strong>No matching resources</strong><span>Change the filters to see other records.</span></div>
          : <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Resource</th><th>Subject</th><th>Type</th><th>Status</th><th>Updated</th></tr></thead><tbody>
            {items.map(item => <tr key={item.resource_id}><td><strong>{item.title}</strong><small>{item.instructor || 'Instructor not set'}</small></td><td>{item.subject_name}</td><td>{item.type_name}</td><td><span className={`admin-status status-${item.status}`}>{item.status}</span></td><td>{new Date(item.updated_at).toLocaleDateString()}</td></tr>)}
          </tbody></table></div>}
      {!loading && total > 0 && <div className="admin-pagination"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} records</span><div><button className="outline-button compact" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="outline-button compact" disabled={page >= pages} onClick={() => setPage(current => current + 1)}>Next</button></div></div>}
    </section>
    <p className="admin-muted">The matching total and status counts are queried from the database, not calculated from the visible page.</p>
  </div>;
}

export type AdminAccount = {
  user_id: number;
  full_name: string;
  username: string;
  email: string;
  role: string;
};

export function AccountProfile({
  account,
  onAccountUpdated,
  notify,
}: {
  account: AdminAccount;
  onAccountUpdated: (account: AdminAccount) => void;
  notify: (message: string) => void;
}) {
  const [fullName, setFullName] = useState(account.full_name);
  const [email, setEmail] = useState(account.email);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError('');
    try {
      const result = await apiRequest<{ user: AdminAccount }>(
        '/api/auth/me',
        jsonOptions('PATCH', { full_name: fullName.trim(), email: email.trim() }),
      );
      onAccountUpdated(result.user);
      notify('Profile updated.');
    } catch (reason) {
      setProfileError(reason instanceof Error ? reason.message : 'Unable to update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError('');
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const result = await apiRequest<{ message: string }>(
        '/api/auth/password/change',
        jsonOptions('POST', { current_password: currentPassword, new_password: newPassword }),
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(result.message);
    } catch (reason) {
      setPasswordError(reason instanceof Error ? reason.message : 'Unable to change your password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return <div className="admin-profile-layout">
    <section className="dashboard-panel profile-identity">
      <span className="profile-avatar">{account.full_name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase()}</span>
      <div><h2>{account.full_name}</h2><p>{account.email}</p><span className="admin-status is-active">Administrator account</span></div>
    </section>
    <form className="dashboard-panel admin-form-panel" onSubmit={saveProfile}>
      <div className="dashboard-panel-heading"><div><h2>Profile details</h2><p>Update your administrator name and email address.</p></div></div>
      <div className="admin-form-grid">
        <label>Full name<input required minLength={2} maxLength={150} autoComplete="name" value={fullName} onChange={event => setFullName(event.target.value)}/></label>
        <label>Email address<input required type="email" maxLength={150} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>
      </div>
      {profileError && <ErrorMessage>{profileError}</ErrorMessage>}
      <button className="primary-button" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</button>
    </form>
    <form className="dashboard-panel admin-form-panel" onSubmit={changePassword}>
      <div className="dashboard-panel-heading"><div><h2>Change password</h2><p>Confirm your current password and choose a new one. Existing passwords are never displayed.</p></div></div>
      <div className="admin-form-grid">
        <label>Current password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)}/></label>
        <span/>
        <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)}/></label>
        <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)}/></label>
      </div>
      {passwordError && <ErrorMessage>{passwordError}</ErrorMessage>}
      <button className="outline-button" disabled={savingPassword}>{savingPassword ? 'Updating…' : 'Update password'}</button>
    </form>
  </div>;
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { LandingPage, PublicResourcesPage, PublicSubjectsPage, subjectCoverClass } from './components/landing-page';
import {
  AccountProfile,
  AdminDashboard,
  CatalogManager,
  DownloadSettings,
  ResourceManager,
  ResourceReports,
  VideoManager,
} from './components/admin/admin-pages';

type Role = 'Guest' | 'Student' | 'Admin';
type Page = 'Landing' | 'Overview' | 'Resources' | 'Subjects' | 'Video lessons' | 'My learning' | 'Profile' | 'Admin overview' | 'Manage resources' | 'Categories' | 'Resource types' | 'Manage videos' | 'Download permissions' | 'Users' | 'Reports' | 'Contact us' | 'Instructors' | 'Blog' | 'About' | 'Login' | 'Register' | 'Admin setup' | 'Forgot password';
type AuthUser = {
  user_id: number;
  full_name: string;
  username: string;
  email: string;
  role: string;
};
type ManagedUser = {
  user_id: number;
  full_name: string;
  username: string;
  email: string;
  role_name: string;
  account_status: 'active' | 'inactive' | 'suspended';
  created_at: string;
};

const resources = [
  { title: 'The Complete Guide to Data Visualization', subject: 'Data Science', type: 'PDF', level: 'Intermediate', instructor: 'Maya Chen', color: 'violet', icon: '▤', date: 'Added today', detail: 'A practical guide to turning raw data into clear, persuasive stories.' },
  { title: 'Foundations of User-Centered Design', subject: 'Design', type: 'HTML', level: 'Beginner', instructor: 'Oliver Grant', color: 'orange', icon: '◈', date: 'Added yesterday', detail: 'Learn the principles and process behind thoughtful digital experiences.' },
  { title: 'Python for Everyday Analysis', subject: 'Programming', type: 'PDF', level: 'Intermediate', instructor: 'Aisha Patel', color: 'blue', icon: '⌘', date: 'Jun 10, 2025', detail: 'Build confidence with Python through real-world data workflows.' },
  { title: 'Building Better Learning Habits', subject: 'Personal growth', type: 'HTML', level: 'Beginner', instructor: 'Noah Williams', color: 'teal', icon: '✳', date: 'Jun 08, 2025', detail: 'Evidence-based techniques to remember more and learn with focus.' },
  { title: 'Modern SQL: Queries that Scale', subject: 'Data Science', type: 'PDF', level: 'Advanced', instructor: 'Maya Chen', color: 'blue', icon: '⌘', date: 'Jun 04, 2025', detail: 'Advanced query patterns for high-volume data systems.' },
  { title: 'Visual Systems for the Web', subject: 'Design', type: 'HTML', level: 'Intermediate', instructor: 'Oliver Grant', color: 'orange', icon: '◈', date: 'May 28, 2025', detail: 'Create consistent, accessible design systems from the ground up.' },
];
const videos = [
  { title: 'Make data tell a story', subject: 'Data Science', length: '18 min', image: 'chart', instructor: 'Maya Chen' },
  { title: 'Designing with accessibility in mind', subject: 'Design', length: '24 min', image: 'design', instructor: 'Oliver Grant' },
  { title: 'Your first Python notebook', subject: 'Programming', length: '32 min', image: 'code', instructor: 'Aisha Patel' },
];
const adminNavItems = [
  { label: 'Dashboard', page: 'Admin overview', icon: '▦' },
  { label: 'Learners & admins', page: 'Users', icon: '♙' },
  { label: 'Subjects & categories', page: 'Categories', icon: '◈' },
  { label: 'Resource types', page: 'Resource types', icon: '▤' },
  { label: 'Learning resources', page: 'Manage resources', icon: '▧' },
  { label: 'Videos', page: 'Manage videos', icon: '▷' },
  { label: 'Download permissions', page: 'Download permissions', icon: '⇩' },
  { label: 'Reports', page: 'Reports', icon: '⌁' },
  { label: 'Profile', page: 'Profile', icon: '◎' },
  { label: 'Logout', page: 'Logout', icon: '↪' },
];

function Brand({ onClick }: { onClick?: () => void }) { return <button type="button" className="brand-mark" onClick={onClick} aria-label="LearnVault home"><span className="brand-icon" aria-hidden="true"><svg viewBox="0 0 32 32" focusable="false"><path d="M2 11.5 16 4l14 7.5L16 19 2 11.5Z" fill="currentColor"/><path d="M8 15v7c4.8 3.2 11.2 3.2 16 0v-7M29 12v8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/></svg></span><span>Learn<span>Vault</span></span></button>; }
function ResourceCard({ item, onClick }: { item: typeof resources[number]; onClick: () => void }) { return <article className="resource-card"><div className={`resource-art ${item.color} ${subjectCoverClass(item.subject)}`}><span>{item.icon}</span><small>{item.type}</small></div><div className="resource-card-body"><div className="card-meta"><span>{item.subject}</span><span>{item.date}</span></div><h3>{item.title}</h3><p>{item.detail}</p><div className="resource-foot"><div className="instructor"><span className="avatar">{item.instructor.split(' ').map(x => x[0]).join('')}</span><span>{item.instructor}</span></div><button className="icon-button" aria-label={`View ${item.title}`} onClick={onClick}>↗</button></div></div></article>; }
function PublicNav({role,page,setPage,onLogout,mobileOpen,setMobileOpen}: {role:Role;page:string;setPage:(page:string)=>void;onLogout:()=>void;mobileOpen:boolean;setMobileOpen:(open:boolean)=>void}) {
  const links = [
    ['Home','Landing'],['Subjects','Subjects'],['Resources','Resources'],['Videos','Video lessons'],['About Us','About'],['Contact Us','Contact us'],
    ...(role === 'Student' ? [['My dashboard','Overview']] : role === 'Admin' ? [['Admin dashboard','Admin overview']] : []),
  ];
  return <header className={`public-nav ${mobileOpen?'public-nav-open':''}`}><div className="public-nav-inner"><Brand onClick={()=>setPage('Landing')}/><button className="public-menu-toggle" aria-label={mobileOpen?'Close navigation':'Open navigation'} onClick={()=>setMobileOpen(!mobileOpen)}>{mobileOpen?'×':'☰'}</button><nav className="public-links" aria-label="Main navigation">{links.map(([label,target])=><button key={target} className={page===target?'current':''} aria-current={page===target?'page':undefined} onClick={()=>{setPage(target);setMobileOpen(false);}}>{label}</button>)}</nav><div className="public-auth-links">{role !== 'Guest' ? <button className="public-login" onClick={onLogout}>Log out</button> : <><button className="public-login" onClick={()=>setPage('Login')}>Log in</button><button className="public-join" onClick={()=>setPage('Register')}>Register <span>→</span></button></>}</div></div></header>;
}
function PublicFooter({role,setPage}: {role:Role;setPage:(page:string)=>void}) {
  const quickLinks: [string, string][] = role === 'Admin'
    ? [['Dashboard', 'Admin overview'], ['Learning resources', 'Manage resources'], ['Subjects & categories', 'Categories'], ['Reports', 'Reports']]
    : [['Home', 'Landing'], ['Explore resources', 'Resources'], ['About us', 'About'], [role === 'Student' ? 'My profile' : 'Register', role === 'Student' ? 'Profile' : 'Register']];
  const subjectsPage = role === 'Admin' ? 'Categories' : 'Subjects';

  return (
    <footer className={`public-footer${role === 'Admin' ? ' admin-public-footer' : ''}`}>
      <div className="public-footer-main">
        <div className="public-footer-about">
          <Brand onClick={() => setPage('Landing')}/>
          <p>A welcoming home for practical study materials, useful ideas, and learning at your own pace.</p>
        </div>
        <div>
          <strong>Quick Links</strong>
          {quickLinks.map(([label, target]) => <button key={target} onClick={() => setPage(target)}>{label}</button>)}
        </div>
        <div>
          <strong>Subjects</strong>
          {['Programming', 'Mathematics', 'Networking', 'Database systems'].map(subject => <button key={subject} onClick={() => setPage(subjectsPage)}>{subject}</button>)}
        </div>
        <div className="public-footer-contact">
          <strong>Contact LearnVault</strong>
          <p>Questions or feedback? Send us a message using the contact form.</p>
          <button onClick={() => setPage('Contact us')}>Contact us <span>→</span></button>
        </div>
      </div>
      <div className="public-footer-bottom">
        <span>© 2026 LearnVault. All rights reserved.</span>
        <span>Learn at your pace. Keep moving forward.</span>
      </div>
    </footer>
  );
}

export default function Home() {
  const [role, setRole] = useState<Role>('Guest');
  const [account, setAccount] = useState<AuthUser | null>(null);
  const [page, setPage] = useState<Page>('Landing');
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All subjects');
  const [level, setLevel] = useState('All levels');
  const [toast, setToast] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const notify = useCallback((message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); }, []);
  const openResource = (item: { title: string }) => {
    if (role === 'Guest') {
      notify('Sign in or register to view protected learning materials.');
      setPage('Login');
      return;
    }
    notify(`Opening ${item.title} in the learning preview.`);
  };

  const selectRole = (nextRole: Role) => {
    setRole(nextRole);
    setPage(nextRole === 'Guest' ? 'Landing' : nextRole === 'Admin' ? 'Admin overview' : 'Overview');
    setMobileMenu(false);
    setQuery('');
  };
  const authenticate = (user: AuthUser) => {
    setAccount(user);
    selectRole(user.role.toLowerCase() === 'admin' ? 'Admin' : 'Student');
  };
  const logout = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        notify('Unable to sign out. Please try again.');
        return;
      }
      setAccount(null);
      selectRole('Guest');
    } catch {
      notify('Unable to reach the account service. Please try again.');
    }
  };
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async response => {
        if (response.status === 401) return;
        if (!response.ok) {
          notify('Unable to verify your account with the server.');
          return;
        }
        const result = await response.json() as { user?: AuthUser };
        if (active && result.user) {
          setAccount(result.user);
          const restoredRole = result.user.role.toLowerCase() === 'admin' ? 'Admin' : 'Student';
          setRole(restoredRole);
          setPage(restoredRole === 'Admin' ? 'Admin overview' : 'Overview');
        }
      })
      .catch(() => {
        if (active) notify('Unable to reach the account service.');
      });
    return () => { active = false; };
  }, [notify]);
  const setActivePage = (item: string) => {
    const adminPages = ['Admin overview', 'Manage resources', 'Categories', 'Resource types', 'Manage videos', 'Download permissions', 'Users', 'Reports'];
    const memberPages = ['Overview', 'Video lessons', 'My learning', 'Profile'];
    if (item === 'Logout') {
      void logout();
      return;
    }
    if (role === 'Guest' && memberPages.includes(item)) {
      notify('Sign in or register to access your learning space.');
      setPage('Login');
    } else if (role !== 'Admin' && adminPages.includes(item)) {
      notify('Administrator access is required for this page.');
    } else {
      setPage(item as Page);
    }
    setMobileMenu(false);
    setQuery('');
  };
  const isAdminWorkspacePage = role === 'Admin' && ['Admin overview', 'Manage resources', 'Categories', 'Resource types', 'Manage videos', 'Download permissions', 'Users', 'Reports', 'Profile'].includes(page);
  const pageTitle = page === 'Overview' ? 'Good morning, Alex' : page === 'Admin overview' ? 'Dashboard' : page;
  const pageDescription = page === 'Overview' ? 'Here’s what’s happening in your learning space today.' : page.includes('Admin') || ['Manage resources', 'Categories', 'Resource types', 'Manage videos', 'Download permissions', 'Users', 'Reports'].includes(page) ? 'Manage your learning portal and keep your community moving forward.' : page === 'Video lessons' ? 'Explore video tutorials picked for your next learning goal.' : page === 'Profile' ? `Manage your ${role === 'Admin' ? 'administrator' : 'learner'} profile and account preferences.` : 'Explore a growing library of practical resources, made for your next step.';
  const showWorkspaceHeading = role === 'Admin'
    ? ['Admin overview', 'Manage resources', 'Categories', 'Resource types', 'Manage videos', 'Download permissions', 'Users', 'Reports', 'Profile'].includes(page)
    : role === 'Student' && ['Overview', 'Video lessons', 'My learning', 'Profile'].includes(page);
  const accountName = account?.full_name ?? (role === 'Admin' ? 'Administrator' : role === 'Guest' ? 'Guest preview' : 'Student');
  const profile = { initials: accountName.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase(), name: accountName, account: role === 'Admin' ? 'Administrator' : role === 'Guest' ? 'Public access' : 'Student account' };

  return   <div className={`portal-shell ${!isAdminWorkspacePage ? 'public-shell' : ''} ${!isAdminWorkspacePage && page === 'Landing' ? 'public-landing-shell' : ''}`}>
    {!isAdminWorkspacePage ? <PublicNav role={role} page={page} setPage={setActivePage} onLogout={() => void logout()} mobileOpen={mobileMenu} setMobileOpen={setMobileMenu}/> : <>
    <aside className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}>
      <div className="sidebar-top"><Brand onClick={() => setActivePage('Landing')}/><button className="mobile-close" onClick={() => setMobileMenu(false)} aria-label="Close menu">×</button></div>
      <div className="sidebar-workspace"><span aria-hidden="true"/>Admin workspace</div>
      <nav className="nav-group" aria-label="Administrator navigation"><div className="nav-label">ADMINISTRATION</div>{adminNavItems.map(item => <button key={item.page} className={`nav-link ${page === item.page ? 'active' : ''}`} onClick={() => setActivePage(item.page)}><span className="nav-icon">{item.icon}</span>{item.label}{item.page === 'Manage resources' && <span className="nav-count">6</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="profile-row"><div className="avatar avatar-large">{profile.initials}</div><div className="profile-info"><strong>{profile.name}</strong><span>{profile.account}</span></div><button className="dots-button" aria-label="Open profile" onClick={() => setActivePage('Profile')}>•••</button></div></div>
    </aside>
    {mobileMenu && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
    </>}
    <main className={isAdminWorkspacePage ? 'main-area' : 'public-main'}>{isAdminWorkspacePage && <header className="topbar"><button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Open navigation">☰</button><div className="breadcrumb">Workspace <span>/</span> <strong>{page === 'Overview' ? 'Overview' : page}</strong></div><button className="outline-button back-to-site-button" aria-label="Back to site" onClick={() => setActivePage('Landing')}><span aria-hidden="true">←</span><span className="back-to-site-label">Back to site</span></button><div className="top-actions"><label className="global-search"><span>⌕</span><input aria-label="Search learning resources" placeholder="Search anything..." value={query} onChange={e => { setQuery(e.target.value); if (page !== 'Resources' && page !== 'Video lessons') setPage('Resources'); }}/><kbd>⌘ K</kbd></label><button className="notification-button" aria-label="Notifications" onClick={() => notify('You’re all caught up!')}>♧<i /></button><span className="top-avatar">{profile.initials}</span></div></header>}
      <div className={isAdminWorkspacePage ? 'page-content' : page === 'Landing' ? 'public-page-content public-landing-content' : 'public-page-content'}>{showWorkspaceHeading && page !== 'Landing' && <div className="page-heading"><div><div className="eyebrow">{role === 'Admin' ? 'LEARNVAULT · ADMINISTRATION' : 'YOUR LEARNING SPACE'} <span className="eyebrow-dot"/> {role === 'Admin' ? 'PORTAL MANAGEMENT' : 'STUDENT DASHBOARD'}</div><h1>{pageTitle}{page === 'Overview' && <span className="wave">✳</span>}</h1><p>{pageDescription}</p></div><div className="heading-actions">{page === 'Overview' && <button className="outline-button" onClick={() => setActivePage('Resources')}>Browse library <span>↗</span></button>}</div></div>}
      {page === 'Landing' && <LandingPage setPage={setActivePage} onExploreSubject={name => { setSubject(name); setActivePage('Resources'); }} />}
      {page === 'Overview' && <><section className="welcome-banner"><div className="welcome-copy"><span className="welcome-kicker">YOUR WEEKLY LEARNING SNAPSHOT</span><h2>Small steps. <em>Big momentum.</em></h2><p>You’ve spent <strong>4h 20m</strong> learning this week. Keep your streak going.</p><button onClick={() => setActivePage('My learning')}>Continue learning <span>→</span></button></div><div className="banner-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-center">✳</div><span className="orbit-dot dot-one"/><span className="orbit-dot dot-two"/><span className="orbit-dot dot-three"/></div><div className="banner-foot">✦ &nbsp; A LITTLE PROGRESS ADDS UP</div></section>
      <section className="stats-grid" aria-label="Learning statistics">{[{ icon: '▤', label: 'Available resources', value: '248', sub: '+12 this month', tone: 'teal' }, { icon: '◈', label: 'Subjects to explore', value: '12', sub: 'Across 4 disciplines', tone: 'violet' }, { icon: '▷', label: 'Video lessons', value: '64', sub: '8.5 hours of learning', tone: 'orange' }, { icon: '✳', label: 'Your learning streak', value: '7 days', sub: 'You’re on a roll!', tone: 'blue' }].map(stat => <div className="stat-card" key={stat.label}><div className={`stat-icon ${stat.tone}`}>{stat.icon}</div><div className="stat-label">{stat.label}</div><div className="stat-value">{stat.value}</div><div className="stat-sub"><span>↗</span> {stat.sub}</div></div>)}</section>
      <section className="section-block"><div className="section-heading"><div><div className="section-kicker">PICK UP WHERE YOU LEFT OFF</div><h2>Recently viewed</h2></div><button className="text-link" onClick={() => setActivePage('My learning')}>View your learning <span>→</span></button></div><div className="continue-card"><div className="continue-cover"><span className="cover-label">DATA SCIENCE</span><div className="cover-graphic"><i/><i/><i/><i/><i/></div><small>LEARNVAULT / FIELD NOTES 01</small></div><div className="continue-content"><div className="continue-top"><span className="pill pill-teal">IN PROGRESS</span><span className="time-note">Last viewed 2h ago</span></div><h3>Foundations of Data Visualization</h3><p>Learn to create clear, compelling visuals that make complex information easy to understand.</p><div className="progress-row"><span>Chapter 3 of 8</span><strong>38%</strong></div><div className="progress-track"><span style={{ width: '38%' }}/></div><button className="continue-button" onClick={() => notify('Picking up where you left off…')}>Continue reading <span>→</span></button></div></div></section>
      <section className="section-block"><div className="section-heading"><div><div className="section-kicker">CURATED FOR YOUR NEXT STEP</div><h2>Recommended resources</h2></div><button className="text-link" onClick={() => setActivePage('Resources')}>Browse all resources <span>→</span></button></div><div className="resource-grid">{resources.slice(0, 3).map(item => <ResourceCard key={item.title} item={item} onClick={() => openResource(item)}/>)}</div></section>
      <section className="section-block"><div className="section-heading"><div><div className="section-kicker">LEARN SOMETHING NEW</div><h2>Popular video lessons</h2></div><button className="text-link" onClick={() => setActivePage('Video lessons')}>Explore videos <span>→</span></button></div><VideoGrid playing={playing} setPlaying={setPlaying} videos={videos}/></section></>}

      {page === 'Resources' && <PublicResourcesPage query={query} setQuery={setQuery} subject={subject} setSubject={setSubject} level={level} setLevel={setLevel} isAuthenticated={Boolean(account)} onRequireLogin={() => setActivePage('Login')}/>}
      {page === 'Subjects' && <PublicSubjectsPage onExploreSubject={name => { setSubject(name); setActivePage('Resources'); }}/>}
      {page === 'Video lessons' && <><div className="filter-bar"><label className="filter-search">⌕ <input placeholder="Search video lessons..." value={query} onChange={e => setQuery(e.target.value)}/></label><select aria-label="Filter videos by subject"><option>All subjects</option><option>Data Science</option><option>Design</option><option>Programming</option></select><button className="outline-button compact" onClick={() => setQuery('')}>Reset filters</button></div><div className="results-line">Popular this week <span>64 lessons available</span></div><VideoGrid playing={playing} setPlaying={setPlaying} videos={videos.filter(v => `${v.title} ${v.subject}`.toLowerCase().includes(query.toLowerCase()))}/></>}
      {page === 'My learning' && <><div className="learning-tabs"><button className="selected">In progress <span>3</span></button><button onClick={() => notify('Showing your saved resources')}>Saved <span>{saved.length}</span></button><button onClick={() => notify('Completed courses will appear here')}>Completed</button></div><div className="continue-card"><div className="continue-cover"><span className="cover-label">DATA SCIENCE</span><div className="cover-graphic"><i/><i/><i/><i/><i/></div><small>LEARNVAULT / FIELD NOTES 01</small></div><div className="continue-content"><div className="continue-top"><span className="pill pill-teal">IN PROGRESS</span></div><h3>Foundations of Data Visualization</h3><p>Learn to create clear, compelling visuals that make complex information easy to understand.</p><div className="progress-row"><span>Chapter 3 of 8</span><strong>38%</strong></div><div className="progress-track"><span style={{width:'38%'}}/></div><button className="continue-button" onClick={() => notify('Picking up where you left off…')}>Continue learning <span>→</span></button></div></div><div className="section-heading learning-more"><div><div className="section-kicker">YOUR BOOKMARKS</div><h2>Saved for later</h2></div></div><div className="resource-grid">{resources.slice(1,3).map(item => <ResourceCard key={item.title} item={item} onClick={() => setSaved(saved.includes(item.title) ? saved.filter(x => x !== item.title) : [...saved,item.title])}/>)}</div></>}
      {page === 'Admin overview' && <AdminDashboard accountName={accountName} onNavigate={setActivePage}/>}
      {page === 'Manage resources' && <ResourceManager notify={notify}/>}
      {page === 'Categories' && <CatalogManager kinds={['subjects','skill-levels']} notify={notify}/>}
      {page === 'Resource types' && <CatalogManager kinds={['resource-types']} notify={notify}/>}
      {page === 'Manage videos' && <VideoManager notify={notify}/>}
      {page === 'Download permissions' && <DownloadSettings notify={notify}/>}
      {page === 'Users' && <Users userSearch={userSearch} setUserSearch={setUserSearch} notify={notify}/>}
      {page === 'Reports' && <ResourceReports/>}
      {page === 'Profile' && (account ? <AccountProfile account={account} onAccountUpdated={setAccount} notify={notify}/> : <p role="status">Loading your account…</p>)}
      {page === 'Contact us' && <ContactPage notify={notify}/>}
      {page === 'Instructors' && <InstructorsPage setPage={setActivePage}/>}
      {page === 'Blog' && <BlogPage setPage={setActivePage}/>}
      {page === 'About' && <AboutPage setPage={setActivePage}/>}
      {['Login','Register','Admin setup','Forgot password'].includes(page) && <AuthPanel page={page} setPage={setActivePage} notify={notify} onAuthenticate={authenticate} role={role}/>}
      </div>
      <PublicFooter role={role} setPage={setActivePage}/>
    </main>
      {toast && <div role="status" className="toast">✳ &nbsp;{toast}</div>}
    </div>;
}

function VideoGrid({videos: items, playing, setPlaying}: {videos: typeof videos; playing: string | null; setPlaying: (title: string | null) => void}) { return <div className="video-grid">{items.map((video) => <article className="video-card" key={video.title}><button className={`video-thumb ${video.image}`} aria-label={`${playing === video.title ? 'Pause' : 'Play'} ${video.title}`} onClick={() => setPlaying(playing === video.title ? null : video.title)}><span className="play-button">{playing === video.title ? 'Ⅱ' : '▶'}</span><span className="video-duration">{video.length}</span><span className="video-art-lines"/></button><div className="video-info"><span>{video.subject}</span><h3>{video.title}</h3><div className="video-byline"><span className="avatar">{video.instructor.split(' ').map(x=>x[0]).join('')}</span>{video.instructor}<button aria-label="Save lesson" onClick={() => setPlaying(video.title)}>♡</button></div></div></article>)}</div>; }
function Users({userSearch,setUserSearch,notify}: {userSearch:string;setUserSearch:(x:string)=>void;notify:(message:string)=>void}) {
  const [users,setUsers]=useState<ManagedUser[]>([]);
  const [statusFilter,setStatusFilter]=useState('all');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [showCreateAdmin,setShowCreateAdmin]=useState(false);
  const [creatingAdmin,setCreatingAdmin]=useState(false);
  const [createAdminError,setCreateAdminError]=useState('');

  useEffect(()=>{
    let active=true;
    fetch('/api/admin/users',{cache:'no-store'})
      .then(async response=>{
        const result=await response.json() as {items?:ManagedUser[];error?:string};
        if(!response.ok) throw new Error(result.error??'Unable to load users.');
        if(!Array.isArray(result.items)) throw new Error('The account service returned an invalid user list.');
        if(active) setUsers(result.items);
      })
      .catch(reason=>{
        if(active) setError(reason instanceof Error?reason.message:'Unable to load users.');
      })
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  const createAdmin=async (event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    setCreatingAdmin(true);
    setCreateAdminError('');
    const formData=new FormData(event.currentTarget);
    try {
      const response=await fetch('/api/admin/users',{
        method:'POST',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({
          full_name:String(formData.get('full_name')??'').trim(),
          email:String(formData.get('email')??'').trim(),
          username:String(formData.get('username')??'').trim(),
          password:String(formData.get('password')??''),
        }),
      });
      const result=await response.json() as {user?:ManagedUser;error?:string};
      if(!response.ok) throw new Error(result.error??'Unable to create administrator.');
      const createdUser=result.user;
      if(!createdUser) throw new Error('The account service returned an invalid response.');
      setUsers(current=>[createdUser,...current]);
      setShowCreateAdmin(false);
      notify('Administrator created. They can now sign in.');
    } catch(reason) {
      setCreateAdminError(reason instanceof Error?reason.message:'Unable to create administrator.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const visibleUsers=users.filter(user=>
    `${user.full_name} ${user.username} ${user.email} ${user.role_name}`.toLowerCase().includes(userSearch.toLowerCase())
    && (statusFilter==='all'||user.account_status===statusFilter)
  );
  return <>
    <div className="admin-toolbar">
      <label className="filter-search">⌕ <input placeholder="Search users..." value={userSearch} onChange={e=>setUserSearch(e.target.value)}/></label>
      <select aria-label="Filter user status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option></select>
      <button className="primary-button" onClick={()=>{setCreateAdminError('');setShowCreateAdmin(true);}}>＋ Add administrator</button>
    </div>
    <section className="panel recent-panel"><div className="table-wrap"><table><thead><tr><th>NAME</th><th>ROLE</th><th>JOINED</th><th>STATUS</th></tr></thead><tbody>{loading?<tr><td colSpan={4}>Loading users…</td></tr>:error?<tr><td colSpan={4} role="alert">{error}</td></tr>:visibleUsers.length?visibleUsers.map(user=><tr key={user.user_id}><td><span className="avatar table-avatar">{user.full_name.split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase()}</span><span className="user-name"><strong>{user.full_name}</strong><small>{user.email}</small></span></td><td><span className="type-tag">{user.role_name}</span></td><td>{new Date(user.created_at).toLocaleDateString()}</td><td><span className={`status-tag ${user.account_status==='active'?'':'draft'}`}>{user.account_status}</span></td></tr>):<tr><td colSpan={4}>No users match these filters.</td></tr>}</tbody></table></div><div className="table-pagination">Showing {visibleUsers.length} of {users.length} accounts</div></section>
    {showCreateAdmin&&<div className="modal-backdrop" onClick={()=>setShowCreateAdmin(false)}><div className="resource-modal" role="dialog" aria-modal="true" aria-labelledby="create-admin-title" onClick={event=>event.stopPropagation()}><button type="button" className="modal-close" onClick={()=>setShowCreateAdmin(false)} aria-label="Close">×</button><div className="section-kicker">ADMINISTRATION</div><h2 id="create-admin-title">Add an administrator</h2><p>Create a separate administrator login. They can access the admin area after signing in.</p><form onSubmit={createAdmin}><label>Full name<input name="full_name" required minLength={2} maxLength={150} autoComplete="name"/></label><label>Email address<input name="email" type="email" required maxLength={150} autoComplete="email"/></label><label>Username <span>(optional)</span><input name="username" minLength={3} maxLength={60} autoComplete="username"/></label><label>Password<input name="password" type="password" required minLength={8} autoComplete="new-password"/></label>{createAdminError&&<p role="alert" className="home-message-error">{createAdminError}</p>}<div className="modal-actions"><button type="button" className="outline-button" disabled={creatingAdmin} onClick={()=>setShowCreateAdmin(false)}>Cancel</button><button className="primary-button" disabled={creatingAdmin}>{creatingAdmin?'Creating…':'Create administrator'}</button></div></form></div></div>}
  </>;
}
function ContactPage({notify}: {notify:(message:string)=>void}) {return <div className="contact-layout"><section className="contact-panel"><span className="section-kicker">WE’RE HERE TO HELP</span><h2>What would you like to learn?</h2><p>Send the LearnVault team a note about the library, a resource, or your learning account. We’ll be glad to help.</p><form onSubmit={event=>{event.preventDefault();event.currentTarget.reset();notify('Thanks for reaching out. Your demo enquiry is ready to be connected.');}}><label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name" placeholder="Alex Morgan"/></label><label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"/></label><label>Your message<textarea name="message" required minLength={10} maxLength={2000} rows={5} placeholder="Tell us how we can help..."/></label><button className="primary-button">Send enquiry <span>→</span></button></form></section><aside className="contact-details"><div><span className="section-kicker">LEARNVAULT</span><h3>A little more about us</h3><p>A public learning resource portal for practical notes, expert lessons, and curious minds.</p></div><div className="contact-detail"><span>SUBJECTS</span><strong>Data Science · Design · Programming · Personal Growth</strong></div><div className="contact-detail"><span>SKILL LEVELS</span><strong>Beginner · Intermediate · Advanced</strong></div><div className="contact-detail"><span>EMAIL</span><a href="mailto:hello@learnvault.example">hello@learnvault.example</a></div><div className="contact-detail"><span>PHONE</span><a href="tel:+15550102048">+1 (555) 010-2048</a></div><small className="demo-contact-note">Sample contact details for this UI demo.</small></aside></div>}
function InstructorsPage({setPage}: {setPage:(page:string)=>void}) {
  const instructors = [
    {name:'Maya Chen',subject:'Data Science',initials:'MC',resources:2,tone:'teal',bio:'Turns complex data into clear, useful stories.'},
    {name:'Oliver Grant',subject:'Design',initials:'OG',resources:2,tone:'violet',bio:'Helps teams build thoughtful digital experiences.'},
    {name:'Aisha Patel',subject:'Programming',initials:'AP',resources:1,tone:'orange',bio:'Makes practical coding skills feel approachable.'},
  ];
  return <section className="public-section-page"><div className="public-page-heading"><span className="section-kicker">PEOPLE BEHIND THE LESSONS</span><h1>Learn from people who do.</h1><p>Meet the practitioners sharing their knowledge across LearnVault.</p></div><div className="instructor-grid">{instructors.map(person=><article className="instructor-card" key={person.name}><div className={`instructor-portrait ${person.tone}`}><span>{person.initials}</span><i>✳</i></div><div className="instructor-card-body"><span className="instructor-subject">{person.subject}</span><h2>{person.name}</h2><p>{person.bio}</p><small>{person.resources} learning resources</small></div></article>)}</div><div className="public-inline-cta"><div><strong>Ready to learn something new?</strong><span>Find a resource that fits your next step.</span></div><button className="primary-button" onClick={()=>setPage('Resources')}>Explore courses →</button></div></section>;
}
function BlogPage({setPage}: {setPage:(page:string)=>void}) {
  const articles=[['4 small habits for more focused learning','PERSONAL GROWTH','A practical routine for making space to learn, one manageable session at a time.'],['How to make data easier to understand','DATA SCIENCE','A few principles for turning information into a story people can follow.'],['Designing for people, not just screens','DESIGN','Start with the questions and needs that shape a more useful experience.']];
  return <section className="public-section-page"><div className="public-page-heading"><span className="section-kicker">THE LEARNVAULT JOURNAL</span><h1>Ideas for your next chapter.</h1><p>Notes, prompts, and practical ideas from our learning community.</p></div><div className="journal-grid">{articles.map(([title,category,summary],index)=><article className="journal-card" key={title}><div className={`journal-art j${index}`}><span>{['✳','▥','◈'][index]}</span></div><div><span className="instructor-subject">{category}</span><h2>{title}</h2><p>{summary}</p><button className="text-link" onClick={()=>setPage('Resources')}>Explore related resources →</button></div></article>)}</div></section>;
}
function AboutPage({setPage}: {setPage:(page:string)=>void}) {
  return <section className="public-section-page"><div className="about-hero"><span className="section-kicker">BUILT FOR THE CURIOUS</span><h1>A little more confidence.<br/><em>A lot more possibility.</em></h1><p>LearnVault brings useful learning notes, clear lessons, and expert perspectives together in one welcoming place. Browse freely, find a subject that sparks your interest, and keep building at your own pace.</p><button className="primary-button" onClick={()=>setPage('Resources')}>Explore the library →</button></div><div className="about-values"><article><span>01</span><h2>Practical by design</h2><p>Focused resources that help turn a new idea into a skill you can use.</p></article><article><span>02</span><h2>Open to everyone</h2><p>Explore public course titles, descriptions, subjects, and learning levels.</p></article><article><span>03</span><h2>Progress at your pace</h2><p>Members can save resources and make their own path through the library.</p></article></div></section>;
}
function AuthPanel({page,setPage,notify,onAuthenticate,role}: {page:string;setPage:(p:string)=>void;notify:(m:string)=>void;onAuthenticate:(user:AuthUser)=>void;role:Role}) {
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [setupKey,setSetupKey] = useState('');
  const [isSubmitting,setIsSubmitting] = useState(false);
  const isForgot = page === 'Forgot password';
  const isAdminSetup = page === 'Admin setup';
  const title = page === 'Login' ? 'Welcome back' : page === 'Register' ? 'Start learning with LearnVault' : isAdminSetup ? 'Set up the first administrator' : 'Reset your password';
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const formData = new FormData(event.currentTarget);
      const endpoint = isForgot
        ? '/api/auth/password-reset'
        : isAdminSetup
          ? '/api/auth/admin-setup'
          : `/api/auth/${page === 'Register' ? 'register' : 'login'}`;
      const payload = isForgot
        ? { email }
        : page === 'Register'
          ? { full_name: String(formData.get('full_name') ?? '').trim(), email, password }
          : isAdminSetup
            ? { full_name: String(formData.get('full_name') ?? '').trim(), email, password, setup_key: setupKey }
            : { email, password };
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { user?: AuthUser; message?: string; error?: string };

      if (!response.ok) {
        notify(result.error ?? 'The request could not be completed.');
        return;
      }
      if (isForgot) {
        notify(result.message ?? 'If the account exists, a reset link will be sent.');
        setPage('Login');
        return;
      }
      if (!result.user) {
        notify('The account service returned an invalid response.');
        return;
      }
      onAuthenticate(result.user);
      notify(page === 'Register' ? 'Your account has been created.' : isAdminSetup ? 'Administrator account created.' : 'You are now signed in.');
    } catch {
      notify('Unable to reach the account service. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };
  return <div className="auth-wrap"><div className="auth-card">
    <span className="auth-mark">L</span><div className="section-kicker">A SPACE FOR YOUR NEXT STEP</div><h2>{title}</h2><p>{page==='Login'?'Sign in to continue your learning journey.':page==='Register'?'Create an account to save resources and follow your progress.':isAdminSetup?'Create the first administrator account. This setup can only be completed once.': 'We’ll help you get back into your account.'}</p>
    <form onSubmit={handleSubmit}>
      {(page==='Register'||isAdminSetup)&&<label>Full name<input name="full_name" required minLength={2} autoComplete="name" placeholder="Alex Morgan"/></label>}
      <label>{page==='Login'?'Email address or username':'Email address'}<input name="email" type={page==='Login'?'text':'email'} required autoComplete={page==='Login'?'username':'email'} placeholder={page==='Login'?'you@example.com or username':'you@example.com'} value={email} onChange={event=>setEmail(event.target.value)}/></label>
      {!isForgot&&<label>Password<input name="password" type="password" required minLength={8} autoComplete={page==='Login'?'current-password':'new-password'} placeholder="At least 8 characters" value={password} onChange={event=>setPassword(event.target.value)}/></label>}
      {isAdminSetup&&<label>Administrator setup key<input name="setup_key" type="password" required autoComplete="off" placeholder="Enter the private setup key" value={setupKey} onChange={event=>setSetupKey(event.target.value)}/></label>}
      {page==='Register'&&<p className="auth-role-note">New accounts are registered as students. Administrator access is provisioned separately.</p>}
      {page==='Register'&&<button type="button" className="auth-link" onClick={()=>setPage('Admin setup')}>Set up the first administrator →</button>}
      {isAdminSetup&&<p className="auth-role-note">Requires the private ADMIN_SETUP_KEY configured on the server. After the first administrator is created, this form will no longer work.</p>}
      <button className="primary-button auth-submit" disabled={isSubmitting}>{isSubmitting?'Please wait…':page==='Login'?'Log in':page==='Register'?'Create account':isAdminSetup?'Create administrator':'Send reset link'} <span>→</span></button>
    </form>
    {page==='Login'&&<button className="auth-link forgot-link" onClick={()=>setPage('Forgot password')}>Forgot password?</button>}
    {page==='Login'&&<div className="auth-switch">First administrator? <button onClick={()=>setPage('Admin setup')}>Open one-time setup</button></div>}
    {isAdminSetup&&<div className="auth-switch">Need a student account? <button onClick={()=>setPage('Register')}>Register as a student</button></div>}
    {page==='Forgot password'&&<div className="auth-switch">Remembered your password? <button onClick={()=>setPage('Login')}>Log in</button></div>}
    <button className="auth-link back-link" onClick={()=>setPage(role==='Guest'?'Landing':role==='Admin'?'Admin overview':'Overview')}>← Back to LearnVault</button><small className="auth-demo-note">Your account is stored securely and sign-in is managed by LearnVault.</small>
  </div></div>;
}

'use client';

const subjects = [
  { name: 'Data science', count: '36 resources', symbol: '▥', tone: 'teal' },
  { name: 'Design', count: '28 resources', symbol: '◈', tone: 'orange' },
  { name: 'Programming', count: '42 resources', symbol: '⌘', tone: 'blue' },
  { name: 'Personal growth', count: '19 resources', symbol: '✳', tone: 'violet' },
];

export function LandingPage({ setPage, notify }: { setPage: (page: string) => void; notify: (message: string) => void }) {
  return <div className="landing-page">
    <section className="landing-hero">
      <div className="landing-copy"><span className="welcome-kicker">A BETTER WAY TO KEEP LEARNING</span><h2>Make room for<br/><em>what’s next.</em></h2><p>Thoughtful resources, expert-led lessons, and a little more momentum for whatever you want to learn.</p><div className="landing-actions"><button className="primary-button" onClick={() => setPage('Resources')}>Browse resources <span>→</span></button><button className="outline-button" onClick={() => setPage('Video lessons')}>Explore lessons</button></div><div className="landing-proof"><div className="avatar-stack"><span>MC</span><span>OG</span><span>AP</span><b>+</b></div><span>Learning together, one good idea at a time.</span></div></div>
      <div className="landing-art" aria-hidden="true"><div className="landing-art-card"><span>FIELD NOTE&nbsp; 01</span><div className="landing-graph"><i/><i/><i/><i/><i/><i/></div><b>Find your next<br/>bright idea.</b><small>LEARNVAULT · OPEN LIBRARY</small></div><i className="landing-star">✳</i><i className="landing-orbit"/></div>
    </section>
    <section className="landing-section"><div className="landing-section-head"><div><span className="section-kicker">FOLLOW YOUR CURIOSITY</span><h2>Explore a subject</h2></div><button className="text-link" onClick={() => setPage('Resources')}>All subjects →</button></div><div className="subject-grid">{subjects.map(s=><button className="subject-card" key={s.name} onClick={()=>setPage('Resources')}><span className={`stat-icon ${s.tone}`}>{s.symbol}</span><strong>{s.name}</strong><small>{s.count}</small><b>↗</b></button>)}</div></section>
    <section className="landing-section"><div className="landing-section-head"><div><span className="section-kicker">A FEW GOOD PLACES TO START</span><h2>Featured resources</h2></div><button className="text-link" onClick={() => setPage('Resources')}>Browse library →</button></div><div className="landing-feature-list">{['The Complete Guide to Data Visualization','Foundations of User-Centered Design','Python for Everyday Analysis'].map((title,i)=><button className="landing-feature" key={title} onClick={()=>setPage('Resources')}><span className={`landing-feature-icon t${i}`}>{['▤','◈','⌘'][i]}</span><span><strong>{title}</strong><small>{['Data Science · PDF · Intermediate','Design · HTML · Beginner','Programming · PDF · Intermediate'][i]}</small></span><b>↗</b></button>)}</div></section>
    <section className="landing-video-strip"><div><span className="section-kicker">LEARN FROM PEOPLE WHO DO</span><h2>Good ideas, in motion.</h2><p>Short, focused lessons to help turn curiosity into capability.</p><button className="text-link" onClick={()=>setPage('Video lessons')}>See all video lessons →</button></div><button className="landing-play" onClick={()=>notify('Video preview is ready to play.')}>▶<span>18 MIN · DATA SCIENCE</span></button></section>
    <section className="landing-about"><div><span className="section-kicker">BUILT FOR THE CURIOUS</span><h2>A library that helps<br/>you move forward.</h2></div><p>LearnVault brings practical, carefully selected learning materials into one calm space. Browse by subject, follow a learning path, and keep the resources that matter close at hand.</p><button className="outline-button" onClick={()=>notify('Contact us at hello@learnvault.example')}>Get in touch <span>→</span></button></section>
  </div>;
}

import Link from 'next/link';
import { Card } from '../components/ui/card';
const subjects = [
  {
    name: 'Data Science',
    description: 'Explore data, analytics, and ways to tell clear stories.',
    symbol: '▥',
    tone: 'text-teal-400',
  },
  {
    name: 'Design',
    description: 'Learn to create thoughtful and accessible experiences.',
    symbol: '◈',
    tone: 'text-orange-400',
  },
  {
    name: 'Programming',
    description: 'Build practical coding skills one lesson at a time.',
    symbol: '⌘',
    tone: 'text-blue-400',
  },
  {
    name: 'Personal Growth',
    description: 'Find ideas for better habits, focus, and everyday learning.',
    symbol: '✳',
    tone: 'text-violet-400',
  },
];

export default function StudentDashboard() {
  return (
    <div className="space-y-8">
      <section className="animate-fade-in rounded-3xl border theme-border bg-gradient-to-br from-indigo-500/10 via-transparent to-emerald-500/10 p-6 md:p-10">
      <span className="text-xs font-semibold tracking-[0.18em] text-indigo-400">YOUR LEARNING SPACE</span>
      <h1 className="mt-3 text-3xl font-bold tracking-tight theme-heading md:text-4xl">Make room for your next idea.</h1>
      <p className="mt-3 max-w-2xl theme-muted">
        Explore practical resources, focused video lessons, and new subjects at your own pace.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
      >
        Explore the learning library <span aria-hidden="true">→</span>
      </Link>
      </section>

      <section aria-labelledby="subjects-heading">
      <div className="mb-4">
        <h2 id="subjects-heading" className="text-xl font-semibold theme-heading">Choose a subject</h2>
        <p className="mt-1 text-sm theme-muted">Start with something you are curious about.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {subjects.map(subject => (
          <Card key={subject.name} className="flex items-start gap-4">
            <span className={`text-2xl ${subject.tone}`} aria-hidden="true">{subject.symbol}</span>
            <div>
              <h3 className="font-semibold theme-heading">{subject.name}</h3>
              <p className="mt-1 text-sm theme-muted">{subject.description}</p>
            </div>
          </Card>
        ))}
      </div>
      </section>

      <Card>
      <h2 className="text-lg font-semibold theme-heading">Learn at your own pace</h2>
      <p className="mt-2 text-sm theme-muted">
        Browse the library whenever you are ready, find a lesson that fits your goals, and keep building your skills step by step.
      </p>
      </Card>
    </div>
  );
}

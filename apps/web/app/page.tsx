const dashboardSections = [
  { title: 'Recent uploads', hint: 'Documents added across projects' },
  { title: 'AI processing status', hint: 'Ingestion queue and indexing' },
  { title: 'Generated outputs', hint: 'Summaries, WBS, registers' },
  { title: 'Recent conversations', hint: 'Document-grounded Q&A' },
  { title: 'Project overview', hint: 'Active workspaces and activity' },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <header className="mb-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">
          AI Project OS
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">
          Phase 1 MVP scaffold
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Upload project documents, let AI understand them, and generate
          grounded project intelligence. This shell is wired to the API and ready
          for feature modules.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {dashboardSections.map((section) => (
          <div
            key={section.title}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-semibold">{section.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{section.hint}</p>
            <div className="mt-4 h-2 w-2/3 rounded-full bg-slate-100" />
          </div>
        ))}
      </section>
    </main>
  );
}

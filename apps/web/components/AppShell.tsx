'use client';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { authErrorMessage, useAuth } from '@/lib/auth';
import { formatDate, initials, slugify } from '@/lib/format';
import { NAV_ITEMS, type View } from '@/lib/nav';
import { useToast } from '@/lib/toast';
import { useWorkspace } from '@/lib/workspace';
import { AssistantPanel } from './AssistantPanel';
import { Brand } from './Brand';
import { DocumentsPanel } from './DocumentsPanel';
import { OverviewPanel } from './OverviewPanel';
import { OutputsPanel } from './OutputsPanel';
import {
  IconArrowRight,
  IconBuilding,
  IconChevronDown,
  IconFile,
  IconGrid,
  IconLayers,
  IconLogout,
  IconMenu,
  IconPlus,
  IconSparkle,
  IconUpload,
  IconX,
} from './icons';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Panel,
  Spinner,
  Textarea,
  cx,
  useDialogBehavior,
} from './ui';

const NAV_ICONS = {
  overview: IconGrid,
  documents: IconFile,
  assistant: IconSparkle,
  outputs: IconLayers,
};

export function AppShell() {
  const { user, logout } = useAuth();
  const {
    organizations,
    organization,
    project,
    projectId,
    role,
    loading,
    error,
    createOrganization,
    createProject,
  } = useWorkspace();
  const [view, setView] = useState<View>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orgDialog, setOrgDialog] = useState(false);
  const [projectDialog, setProjectDialog] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const drawerRef = useDialogBehavior(mobileOpen, () => setMobileOpen(false));

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [projectId, view]);

  if (loading && organizations.length === 0) {
    return <WorkspaceSplash />;
  }

  if (error && organizations.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper p-6">
        <Panel className="w-full max-w-md p-6">
          <Brand />
          <p className="label-mono mt-6 text-danger">Connection problem</p>
          <h1 className="mt-2 font-display text-[20px] font-semibold tracking-tight">
            Could not open your workspace
          </h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
            {error}
          </p>
          <div className="mt-5 flex gap-2">
            <Button onClick={() => window.location.reload()}>Reload</Button>
            <Button
              variant="ghost"
              onClick={() => void signOut()}
              disabled={signingOut}
            >
              Sign out
            </Button>
          </div>
        </Panel>
      </div>
    );
  }

  if (organizations.length === 0) {
    return (
      <Onboarding
        email={user?.email ?? ''}
        fullName={user?.fullName ?? ''}
        signingOut={signingOut}
        onSignOut={() => void signOut()}
        onCreateOrganization={createOrganization}
      />
    );
  }

  const sidebar = (
    <SidebarContent
      view={view}
      onNavigate={setView}
      onCreateOrganization={() => setOrgDialog(true)}
      onCreateProject={() => setProjectDialog(true)}
      onClose={() => setMobileOpen(false)}
      showClose={Boolean(mobileOpen)}
    />
  );

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="hidden bg-ink lg:sticky lg:top-0 lg:flex lg:h-screen">
        {sidebar}
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-paper">
          <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-control border border-line bg-surface text-ink-soft lg:hidden"
              aria-label="Open navigation"
            >
              <IconMenu width={17} height={17} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="label-mono truncate text-muted">
                {organization?.name ?? 'Organization'}
                {project ? ` / ${project.name}` : ''}
              </p>
              <h1 className="truncate font-display text-[15px] font-semibold leading-tight tracking-tight">
                {NAV_ITEMS.find((item) => item.id === view)?.label ?? 'Overview'}
              </h1>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              {role ? <Badge>{role}</Badge> : null}
              {project?.status === 'ARCHIVED' ? (
                <Badge tone="amber">Archived</Badge>
              ) : null}
            </div>
            {projectId ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Upload documents"
                  onClick={() => setView('documents')}
                >
                  <IconUpload width={14} height={14} />
                  <span className="hidden sm:inline">Upload</span>
                </Button>
                <Button
                  size="sm"
                  aria-label="Ask the assistant"
                  onClick={() => setView('assistant')}
                >
                  <IconSparkle width={14} height={14} />
                  <span className="hidden sm:inline">Ask</span>
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-6 sm:py-5 lg:px-8">
          {projectId ? (
            <div key={projectId}>
              {view === 'overview' ? (
                <OverviewPanel onNavigate={setView} />
              ) : null}
              {view === 'documents' ? <DocumentsPanel /> : null}
              {view === 'assistant' ? <AssistantPanel /> : null}
              {view === 'outputs' ? <OutputsPanel /> : null}
            </div>
          ) : loading ? (
            <div className="flex min-h-[50vh] items-center justify-center gap-2 text-[12px] text-muted">
              <Spinner size={16} /> Loading projects
            </div>
          ) : (
            <div className="flex min-h-[60vh] items-center justify-center">
              <Panel className="w-full max-w-lg">
                <EmptyState
                  title="Create the first project"
                  description={`${organization?.name ?? 'This organization'} is ready. Projects keep documents, conversations and outputs isolated.`}
                  action={
                    <Button onClick={() => setProjectDialog(true)}>
                      <IconPlus width={15} height={15} />
                      New project
                    </Button>
                  }
                />
              </Panel>
            </div>
          )}
        </main>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
            tabIndex={-1}
            className="animate-fade absolute inset-y-0 left-0 flex w-[86%] max-w-[300px] flex-col bg-ink shadow-lift"
          >
            {sidebar}
          </div>
        </div>
      ) : null}

      <Modal
        open={orgDialog}
        title="New organization"
        description="Organizations isolate projects, members and document access."
        onClose={() => setOrgDialog(false)}
      >
        <CreateOrganizationForm onDone={() => setOrgDialog(false)} />
      </Modal>

      <Modal
        open={projectDialog}
        title="New project"
        description="A project holds one document set, its assistant threads and outputs."
        onClose={() => setProjectDialog(false)}
      >
        <CreateProjectForm
          organizationName={organization?.name ?? ''}
          onCreate={createProject}
          onDone={() => setProjectDialog(false)}
        />
      </Modal>
    </div>
  );
}

function WorkspaceSplash() {
  return (
    <div className="grid-paper grid min-h-screen place-items-center bg-paper px-6">
      <div className="flex flex-col items-center gap-5">
        <Brand />
        <Spinner size={20} />
        <p className="label-mono text-muted">Opening workspace</p>
      </div>
    </div>
  );
}

function Onboarding({
  email,
  fullName,
  signingOut,
  onSignOut,
  onCreateOrganization,
}: {
  email: string;
  fullName: string;
  signingOut: boolean;
  onSignOut: () => void;
  onCreateOrganization: (
    name: string,
    slug: string,
  ) => Promise<{ id: string }>;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.02fr_0.98fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-paper lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-16 right-10 h-40 w-40 rounded-full border border-white/10" />
        <Brand tone="dark" />
        <div className="max-w-md">
          <h1 className="font-display text-[36px] font-semibold leading-[1.05] tracking-tight">
            First, create the
            <br />
            <span className="text-signal">workspace.</span>
          </h1>
          <p className="mt-4 text-[13px] leading-relaxed text-paper opacity-60">
            You are signed in as {fullName || email}. Create an organization to
            hold your projects, then add the project record.
          </p>
          <ol className="mt-8 space-y-3">
            {[
              ['Organization', 'Owned by you, with role-based members.'],
              ['Project', 'One isolated document workspace.'],
              ['Index', 'Upload documents and let ingestion run.'],
            ].map(([title, description], index) => (
              <li
                key={title}
                className="flex gap-3 border-t border-white/10 pt-3"
              >
                <span className="label-mono mt-0.5 text-signal">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="text-[12.5px] font-medium">{title}</p>
                  <p className="mt-0.5 text-[11.5px] text-paper opacity-60">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="label-mono text-white/60">AI Project OS · Phase 01</p>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Brand />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className="ml-auto flex items-center gap-1.5 text-[12px] text-muted transition-colors hover:text-ink disabled:opacity-50"
          >
            <IconLogout width={15} height={15} />
            Sign out
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[430px]">
            <h2 className="font-display text-[30px] font-semibold leading-tight tracking-tight">
              Create your organization
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Projects, members and documents live inside an organization. You
              will be its owner.
            </p>
            <p className="label-mono mt-3 text-muted">Step 01 / 03</p>
            <Panel className="mt-6 p-5">
              <CreateOrganizationForm onCreate={onCreateOrganization} />
            </Panel>
            <p className="label-mono mt-4 truncate text-muted">
              Signed in as {email}
            </p>
          </div>
        </div>

        <p className="label-mono text-center text-muted">
          Private by default · Role-based access
        </p>
      </main>
    </div>
  );
}

function CreateOrganizationForm({
  onDone,
  onCreate,
}: {
  onDone?: () => void;
  onCreate?: (name: string, slug: string) => Promise<{ id: string }>;
}) {
  const workspace = useWorkspace();
  const create = onCreate ?? workspace.createOrganization;
  const toast = useToast();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveSlug = slugTouched ? slug : slugify(name);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter an organization name.');
      return;
    }
    if (effectiveSlug.length < 2) {
      setError('Enter a slug of at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(effectiveSlug)) {
      setError('Slug must be lowercase letters, numbers and single hyphens.');
      return;
    }
    setBusy(true);
    try {
      await create(name.trim(), effectiveSlug);
      toast.success('Organization created');
      setName('');
      setSlug('');
      setSlugTouched(false);
      onDone?.();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Organization name" htmlFor="org-name">
        <Input
          id="org-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Northline Projects"
          required
          minLength={2}
          autoFocus
        />
      </Field>
      <Field
        label="Slug"
        htmlFor="org-slug"
        hint="Used in URLs and workspace references."
      >
        <Input
          id="org-slug"
          value={effectiveSlug}
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(event.target.value.toLowerCase());
          }}
          placeholder="northline-projects"
          required
          minLength={2}
          maxLength={60}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
        />
      </Field>
      {error ? (
        <p className="rounded-control border border-danger bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Spinner size={14} /> : null}
        Create organization
        {!busy ? <IconArrowRight width={15} height={15} /> : null}
      </Button>
    </form>
  );
}

function CreateProjectForm({
  organizationName,
  onCreate,
  onDone,
}: {
  organizationName: string;
  onCreate: (name: string, description?: string) => Promise<unknown>;
  onDone: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter a project name.');
      return;
    }
    setBusy(true);
    try {
      await onCreate(name.trim(), description.trim() || undefined);
      toast.success('Project created');
      setName('');
      setDescription('');
      onDone();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Project name" htmlFor="project-name">
        <Input
          id="project-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Riverside Bridge Replacement"
          required
          minLength={2}
          maxLength={120}
          autoFocus
        />
      </Field>
      <Field
        label="Description"
        htmlFor="project-description"
        hint={`Created inside ${organizationName || 'this organization'}. Optional.`}
      >
        <Textarea
          id="project-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Scope, client and purpose of the project record."
          maxLength={2000}
          rows={3}
        />
      </Field>
      {error ? (
        <p className="rounded-control border border-danger bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Spinner size={14} /> : null}
        Create project
        {!busy ? <IconArrowRight width={15} height={15} /> : null}
      </Button>
    </form>
  );
}

function SidebarContent({
  view,
  onNavigate,
  onCreateOrganization,
  onCreateProject,
  onClose,
  showClose,
}: {
  view: View;
  onNavigate: (view: View) => void;
  onCreateOrganization: () => void;
  onCreateProject: () => void;
  onClose: () => void;
  showClose: boolean;
}) {
  const { user, logout } = useAuth();
  const {
    organizations,
    organization,
    projects,
    project,
    orgId,
    projectId,
    role,
    selectOrganization,
    selectProject,
  } = useWorkspace();
  const [orgOpen, setOrgOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const orgRef = useDismiss(orgOpen, () => setOrgOpen(false));
  const projectRef = useDismiss(projectOpen, () => setProjectOpen(false));

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-5">
        <Brand tone="dark" />
        {showClose ? (
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-control text-paper opacity-60 transition-colors hover:bg-white/10 hover:opacity-100"
            aria-label="Close navigation"
          >
            <IconX width={16} height={16} />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4">
        <div ref={orgRef} className="relative">
          <p className="label-mono mb-1.5 px-1 text-white/60">Organization</p>
          <button
            type="button"
            onClick={() => setOrgOpen((value) => !value)}
            aria-expanded={orgOpen}
            aria-haspopup="listbox"
            className="flex w-full items-center gap-2 rounded-control border border-white/10 bg-white/5 px-2.5 py-2 text-left text-paper transition-colors hover:bg-white/10"
          >
            <IconBuilding
              width={15}
              height={15}
              className="shrink-0 text-signal"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium">
                {organization?.name ?? 'Select organization'}
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-white/60">
                {organization?.slug ?? 'No organization'} · {role ?? '—'}
              </span>
            </span>
            <IconChevronDown
              width={13}
              height={13}
              className={cx(
                'shrink-0 text-white/60 transition-transform',
                orgOpen && 'rotate-180',
              )}
            />
          </button>
          {orgOpen ? (
            <div className="absolute left-0 right-0 z-40 mt-1 overflow-hidden rounded-control border border-white/10 bg-[#1d2025] shadow-lift">
              <ul className="max-h-52 overflow-y-auto py-1">
                {organizations.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.id !== orgId) selectOrganization(item.id);
                        setOrgOpen(false);
                      }}
                      className={cx(
                        'flex w-full items-center gap-2 px-2.5 py-2 text-left text-[12px] transition-colors hover:bg-white/10',
                        item.id === orgId
                          ? 'text-paper'
                          : 'text-paper opacity-70',
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {item.name}
                      </span>
                      <span className="label-mono text-white/60">
                        {item.memberships?.[0]?.role ?? '—'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setOrgOpen(false);
                  onCreateOrganization();
                }}
                className="flex w-full items-center gap-2 border-t border-white/10 px-2.5 py-2 text-[12px] text-signal transition-colors hover:bg-white/10"
              >
                <IconPlus width={14} height={14} />
                New organization
              </button>
            </div>
          ) : null}
        </div>

        <div ref={projectRef} className="relative">
          <p className="label-mono mb-1.5 px-1 text-white/60">Project</p>
          <button
            type="button"
            onClick={() => setProjectOpen((value) => !value)}
            aria-expanded={projectOpen}
            aria-haspopup="listbox"
            className="flex w-full items-center gap-2 rounded-control border border-white/10 bg-white/5 px-2.5 py-2 text-left text-paper transition-colors hover:bg-white/10"
          >
            <span
              className={cx(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                project?.status === 'ARCHIVED' ? 'bg-white/40' : 'bg-teal',
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium">
                {project?.name ?? 'Select project'}
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-white/60">
                {projects.length} project{projects.length === 1 ? '' : 's'} ·{' '}
                {project?.status === 'ARCHIVED' ? 'Archived' : 'Active'}
              </span>
            </span>
            <IconChevronDown
              width={13}
              height={13}
              className={cx(
                'shrink-0 text-white/60 transition-transform',
                projectOpen && 'rotate-180',
              )}
            />
          </button>
          {projectOpen ? (
            <div className="absolute left-0 right-0 z-40 mt-1 overflow-hidden rounded-control border border-white/10 bg-[#1d2025] shadow-lift">
              <ul className="max-h-52 overflow-y-auto py-1">
                {projects.length === 0 ? (
                  <li className="px-2.5 py-2 text-[11.5px] text-white/60">
                    No projects yet.
                  </li>
                ) : (
                  projects.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.id !== projectId) selectProject(item.id);
                          setProjectOpen(false);
                        }}
                        className={cx(
                          'flex w-full items-center gap-2 px-2.5 py-2 text-left text-[12px] transition-colors hover:bg-white/10',
                          item.id === projectId
                            ? 'text-paper'
                            : 'text-paper opacity-70',
                        )}
                      >
                        <span
                          className={cx(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            item.status === 'ARCHIVED'
                              ? 'bg-white/40'
                              : 'bg-teal',
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {item.name}
                        </span>
                        <span className="label-mono text-white/60">
                          {formatDate(item.createdAt)}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setProjectOpen(false);
                  onCreateProject();
                }}
                className="flex w-full items-center gap-2 border-t border-white/10 px-2.5 py-2 text-[12px] text-signal transition-colors hover:bg-white/10"
              >
                <IconPlus width={14} height={14} />
                New project
              </button>
            </div>
          ) : null}
        </div>

        <nav className="space-y-1 pt-1">
          <p className="label-mono mb-1.5 px-1 text-white/60">Workspace</p>
          {NAV_ITEMS.map((item) => {
            const Icon = NAV_ICONS[item.id];
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors',
                  active
                    ? 'bg-white/10 text-paper'
                    : 'text-paper hover:bg-white/5',
                )}
              >
                {active ? (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-signal" />
                ) : null}
                <Icon width={16} height={16} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-medium leading-tight">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-tight text-white/60">
                    {item.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 px-3 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-signal-strong text-[11px] font-semibold text-white">
            {initials(user?.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-paper">
              {user?.fullName ?? 'Signed in'}
            </p>
            <p className="truncate text-[10.5px] text-white/60">
              {user?.email ?? ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-paper opacity-60 transition-colors hover:bg-white/10 hover:opacity-100 disabled:opacity-30"
            aria-label="Sign out"
            title="Sign out"
          >
            <IconLogout width={15} height={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        close();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.document.addEventListener('mousedown', onPointerDown);
    window.document.addEventListener('keydown', onKeyDown);
    return () => {
      window.document.removeEventListener('mousedown', onPointerDown);
      window.document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);
  return ref;
}

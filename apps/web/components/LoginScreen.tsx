'use client';

import { useState, type FormEvent } from 'react';
import { authErrorMessage, useAuth } from '@/lib/auth';
import { Brand } from './Brand';
import { IconAlert, IconArrowRight, IconCheck } from './icons';
import { Button, Field, Input, Panel, Spinner, cx } from './ui';

const STEPS = [
  {
    title: 'Index the project record',
    description: 'Contracts, reports, registers and correspondence become searchable.',
  },
  {
    title: 'Ask grounded questions',
    description: 'Every answer cites the document chunks it used — or says it cannot find one.',
  },
  {
    title: 'Draft the deliverables',
    description: 'Summaries, WBS, activity, milestone and risk registers, ready to edit.',
  },
];

export function LoginScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(fullName.trim(), email.trim(), password);
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.06fr_0.94fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-paper lg:flex">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[26rem] w-[26rem] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-[18rem] w-[18rem] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-white/10" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-24 w-px bg-white/10" />

        <Brand tone="dark" />

        <div className="relative max-w-lg">
          <h1 className="font-display text-[42px] font-semibold leading-[1.02] tracking-tight text-paper">
            Project truth,
            <br />
            grounded in the
            <br />
            <span className="text-signal">document record.</span>
          </h1>
          <p className="mt-5 max-w-md text-[13.5px] leading-relaxed text-paper opacity-60">
            A working surface for project professionals: upload the record, ask
            precise questions, and draft the deliverables — without leaving the
            evidence behind.
          </p>

          <ol className="mt-10 space-y-4">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-4 border-t border-white/10 pt-4"
              >
                <span className="label-mono mt-0.5 text-signal">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="text-[12.5px] font-medium text-paper">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-paper opacity-60">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center gap-2 text-paper opacity-60">
          <IconCheck width={14} height={14} className="text-signal opacity-100" />
          <p className="label-mono">
            Local mode available — no AI key required to evaluate
          </p>
        </div>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Brand />
          </div>
          <p className="label-mono ml-auto text-muted">Phase 01 · MVP</p>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">
            <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight">
              {mode === 'login'
                ? 'Sign in to the record.'
                : 'Create your account.'}
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              {mode === 'login'
                ? 'Continue to your organizations, projects and document-grounded assistant.'
                : 'Start a private workspace. You will create your first organization next.'}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-1 rounded-control border border-line bg-paper-2 p-1">
              {(['login', 'register'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setMode(option);
                    setError(null);
                  }}
                  className={cx(
                    'h-10 rounded-[4px] text-[12.5px] font-medium transition-colors sm:h-8',
                    mode === option
                      ? 'bg-surface text-ink shadow-panel'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {option === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <Panel className="mt-4 p-5">
              <form onSubmit={submit} className="space-y-4">
                {mode === 'register' ? (
                  <Field label="Full name" htmlFor="fullName">
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      autoComplete="name"
                      placeholder="Alex Morgan"
                      required
                      minLength={2}
                    />
                  </Field>
                ) : null}
                <Field label="Email" htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    placeholder="you@company.com"
                    required
                  />
                </Field>
                <Field
                  label="Password"
                  htmlFor="password"
                  hint={
                    mode === 'register'
                      ? 'Minimum 8 characters.'
                      : undefined
                  }
                >
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={
                      mode === 'register'
                        ? 'new-password'
                        : 'current-password'
                    }
                    placeholder="••••••••"
                    required
                    minLength={8}
                  />
                </Field>

                {error ? (
                  <div className="flex items-start gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5 text-[12px] leading-snug text-danger">
                    <IconAlert
                      width={15}
                      height={15}
                      className="mt-0.5 shrink-0"
                    />
                    <p className="flex-1">{error}</p>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting ? <Spinner size={14} /> : null}
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                  {!submitting ? (
                    <IconArrowRight width={15} height={15} />
                  ) : null}
                </Button>
              </form>
            </Panel>

            <p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted">
              Sessions refresh automatically. Your projects stay isolated to
              your organization.
            </p>
          </div>
        </div>

        <p className="label-mono text-center text-muted">
          AI Project OS · Document-grounded project intelligence
        </p>
      </main>
    </div>
  );
}

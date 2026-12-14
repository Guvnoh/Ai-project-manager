import type { Config } from 'tailwindcss';

const config: Config = {
  future: { hoverOnlyWhenSupported: true },
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: 'var(--paper)',
        'paper-2': 'var(--paper-2)',
        surface: 'var(--surface)',
        ink: {
          DEFAULT: 'var(--ink)',
          soft: 'var(--ink-soft)',
        },
        muted: 'var(--muted)',
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
        },
        signal: {
          DEFAULT: 'var(--signal)',
          ink: 'var(--signal-ink)',
          soft: 'var(--signal-soft)',
        },
        'signal-strong': 'var(--signal-strong)',
        teal: {
          DEFAULT: 'var(--teal)',
          soft: 'var(--teal-soft)',
        },
        amber: {
          DEFAULT: 'var(--amber)',
          soft: 'var(--amber-soft)',
        },
        danger: {
          DEFAULT: 'var(--danger)',
          soft: 'var(--danger-soft)',
        },
        slate: {
          DEFAULT: 'var(--slate)',
          soft: 'var(--slate-soft)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: [
          'var(--font-display)',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      boxShadow: {
        panel: '0 1px 0 rgba(21, 23, 26, 0.04), 0 8px 24px -18px rgba(21, 23, 26, 0.35)',
        lift: '0 18px 40px -24px rgba(21, 23, 26, 0.45)',
      },
      borderRadius: {
        control: '6px',
        panel: '10px',
      },
    },
  },
  plugins: [],
};

export default config;

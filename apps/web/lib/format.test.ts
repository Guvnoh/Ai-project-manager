import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  initials,
  nid,
  relativeTime,
  slugify,
} from './format';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('formatBytes', () => {
  it('handles zero and invalid values', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-10)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
  });

  it('formats bytes and kilobytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('formats megabytes with rounding above ten', () => {
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});

describe('dates', () => {
  it('returns an em dash for missing or invalid dates', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('not-a-date')).toBe('—');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });

  it('formats local calendar dates', () => {
    expect(formatDate(new Date(2026, 11, 13))).toBe('13 Dec 2026');
  });
});

describe('relativeTime', () => {
  it('returns an em dash for invalid input', () => {
    expect(relativeTime(null)).toBe('—');
    expect(relativeTime('nope')).toBe('—');
  });

  it('describes recent times', () => {
    const now = new Date(2026, 11, 13, 12, 0, 0);
    vi.spyOn(Date, 'now').mockReturnValue(now.getTime());

    expect(relativeTime(new Date(2026, 11, 13, 11, 59, 40))).toBe('just now');
    expect(relativeTime(new Date(2026, 11, 13, 11, 55, 0))).toBe('5m ago');
    expect(relativeTime(new Date(2026, 11, 13, 10, 0, 0))).toBe('2h ago');
    expect(relativeTime(new Date(2026, 11, 10, 12, 0, 0))).toBe('3d ago');
  });

  it('falls back to a calendar date after a week', () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 13, 12, 0, 0).getTime());
    expect(relativeTime(new Date(2026, 11, 1, 12, 0, 0))).toBe('01 Dec 2026');
  });
});

describe('initials', () => {
  it('handles empty and single names', () => {
    expect(initials()).toBe('?');
    expect(initials('   ')).toBe('?');
    expect(initials('Avery')).toBe('AV');
  });

  it('uses first and last name parts', () => {
    expect(initials('Avery Cole')).toBe('AC');
    expect(initials('Mary Jane Watson')).toBe('MW');
  });
});

describe('slugify', () => {
  it('produces URL-safe slugs', () => {
    expect(slugify('  Northline Projects! ')).toBe('northline-projects');
    expect(slugify('A/B -- C')).toBe('a-b-c');
  });

  it('caps slug length at 60 characters', () => {
    expect(slugify('a'.repeat(80))).toHaveLength(60);
  });
});

describe('nid', () => {
  it('uses the supplied prefix', () => {
    expect(nid('risk')).toMatch(/^risk-[a-z0-9]+$/);
    expect(nid()).toMatch(/^row-[a-z0-9]+$/);
  });
});

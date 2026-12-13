import { AiOutputType } from '@prisma/client';
import {
  ActivityRegisterContent,
  AiOutputContent,
  MilestoneRegisterContent,
  OUTPUT_LABELS,
  OutputSource,
  RiskRegisterContent,
  SummaryContent,
  WbsContent,
} from './output-content';
import { RetrievedChunk } from '../assistant/retrieval.service';

function truncate(value: string, max: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length <= max ? normalized : `${normalized.slice(0, max)}…`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function code(prefix: string, index: number): string {
  return `${prefix}-${String(index + 1).padStart(3, '0')}`;
}

export function toSources(chunks: RetrievedChunk[]): OutputSource[] {
  return chunks.map((chunk) => ({
    chunkId: chunk.id,
    documentId: chunk.documentId,
    filename: chunk.filename,
    snippet: truncate(chunk.content, 300),
    similarity: Number(Number(chunk.similarity).toFixed(4)),
  }));
}

export function parseJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Model response did not contain a JSON object');
  }
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Model response JSON was not an object');
  }
  return parsed as Record<string, unknown>;
}

const WBS_PHASES = [
  {
    name: 'Initiation & Planning',
    description: 'Confirm scope, objectives, stakeholders and baseline plan.',
  },
  {
    name: 'Design & Engineering',
    description: 'Develop design deliverables and technical specifications.',
  },
  {
    name: 'Procurement',
    description: 'Procure materials, equipment and subcontracts.',
  },
  {
    name: 'Execution / Construction',
    description: 'Execute the works against the approved plan.',
  },
  {
    name: 'Testing & Commissioning',
    description: 'Verify, test and commission deliverables.',
  },
  {
    name: 'Closeout & Handover',
    description: 'Finalise documentation, handover and lessons learned.',
  },
];

const MILESTONES = [
  { milestone: 'Project kickoff', description: 'Team mobilised and scope confirmed.' },
  { milestone: 'Design freeze', description: 'Design deliverables approved.' },
  { milestone: 'Procurement complete', description: 'All key materials and subcontracts awarded.' },
  { milestone: 'Execution complete', description: 'Works completed per the plan.' },
  { milestone: 'Handover', description: 'Final documentation and handover complete.' },
];

const RISKS = [
  {
    risk: 'Scope creep',
    description: 'Uncontrolled changes to the agreed scope.',
    likelihood: 'Medium',
    impact: 'High',
    mitigation: 'Formal change control with impact assessment.',
  },
  {
    risk: 'Incomplete documentation',
    description: 'Missing or unclear source documents.',
    likelihood: 'Medium',
    impact: 'Medium',
    mitigation: 'Document completeness review and gap log.',
  },
  {
    risk: 'Schedule delays',
    description: 'Activities slip beyond planned dates.',
    likelihood: 'Medium',
    impact: 'High',
    mitigation: 'Regular progress reviews and critical-path tracking.',
  },
  {
    risk: 'Cost overruns',
    description: 'Actual costs exceed the approved budget.',
    likelihood: 'Medium',
    impact: 'High',
    mitigation: 'Cost monitoring and contingency management.',
  },
];

export function scaffoldContent(
  projectName: string,
  type: AiOutputType,
  sources: OutputSource[],
): AiOutputContent {
  const title = `${projectName} — ${OUTPUT_LABELS[type]}`;
  const base = { title, sources, generatedBy: 'local' as const };

  switch (type) {
    case AiOutputType.SUMMARY: {
      const excerpt = sources[0]?.snippet;
      const summary: SummaryContent = {
        ...base,
        summary: excerpt
          ? `Draft summary based on the indexed project documents. Key excerpt: "${excerpt}"`
          : `Draft summary for ${projectName}. Upload and index project documents to ground this content.`,
        keyPoints: sources
          .slice(0, 5)
          .map((source) => `${source.filename}: ${source.snippet}`),
      };
      return summary;
    }
    case AiOutputType.WBS: {
      const wbs: WbsContent = {
        ...base,
        items: WBS_PHASES.map((phase, index) => ({
          code: String(index + 1),
          level: 1,
          name: phase.name,
          description: phase.description,
        })),
      };
      return wbs;
    }
    case AiOutputType.ACTIVITY_REGISTER: {
      const register: ActivityRegisterContent = {
        ...base,
        rows: WBS_PHASES.map((phase, index) => ({
          id: code('A', index),
          activity: phase.name,
          description: phase.description,
          owner: 'TBD',
          startDate: '',
          finishDate: '',
          status: 'Planned',
        })),
      };
      return register;
    }
    case AiOutputType.MILESTONE_REGISTER: {
      const register: MilestoneRegisterContent = {
        ...base,
        rows: MILESTONES.map((milestone, index) => ({
          id: code('M', index),
          milestone: milestone.milestone,
          description: milestone.description,
          dueDate: '',
          status: 'Planned',
        })),
      };
      return register;
    }
    case AiOutputType.RISK_REGISTER: {
      const register: RiskRegisterContent = {
        ...base,
        rows: RISKS.map((risk, index) => ({
          id: code('R', index),
          risk: risk.risk,
          description: risk.description,
          likelihood: risk.likelihood,
          impact: risk.impact,
          mitigation: risk.mitigation,
          owner: 'TBD',
          status: 'Open',
        })),
      };
      return register;
    }
    default:
      throw new Error(`Unsupported output type: ${type}`);
  }
}

export function normalizeModelContent(
  projectName: string,
  type: AiOutputType,
  raw: Record<string, unknown>,
  sources: OutputSource[],
): AiOutputContent {
  const title =
    asString(raw.title).trim() || `${projectName} — ${OUTPUT_LABELS[type]}`;
  const base = { title, sources, generatedBy: 'openai' as const };

  switch (type) {
    case AiOutputType.SUMMARY: {
      const summary = asString(raw.summary).trim();
      if (!summary) {
        throw new Error('Model response missing summary');
      }
      const content: SummaryContent = {
        ...base,
        summary,
        keyPoints: asStringArray(raw.keyPoints),
      };
      return content;
    }
    case AiOutputType.WBS: {
      if (!Array.isArray(raw.items)) {
        throw new Error('Model response missing WBS items');
      }
      const content: WbsContent = {
        ...base,
        items: asRows(raw.items).map((item, index) => ({
          code: asString(item.code, String(index + 1)),
          level: asNumber(item.level, 1),
          name: asString(item.name),
          description: asString(item.description),
        })),
      };
      return content;
    }
    case AiOutputType.ACTIVITY_REGISTER: {
      if (!Array.isArray(raw.rows)) {
        throw new Error('Model response missing activity rows');
      }
      const content: ActivityRegisterContent = {
        ...base,
        rows: asRows(raw.rows).map((row, index) => ({
          id: asString(row.id, code('A', index)),
          activity: asString(row.activity),
          description: asString(row.description),
          owner: asString(row.owner, 'TBD'),
          startDate: asString(row.startDate),
          finishDate: asString(row.finishDate),
          status: asString(row.status, 'Planned'),
        })),
      };
      return content;
    }
    case AiOutputType.MILESTONE_REGISTER: {
      if (!Array.isArray(raw.rows)) {
        throw new Error('Model response missing milestone rows');
      }
      const content: MilestoneRegisterContent = {
        ...base,
        rows: asRows(raw.rows).map((row, index) => ({
          id: asString(row.id, code('M', index)),
          milestone: asString(row.milestone),
          description: asString(row.description),
          dueDate: asString(row.dueDate),
          status: asString(row.status, 'Planned'),
        })),
      };
      return content;
    }
    case AiOutputType.RISK_REGISTER: {
      if (!Array.isArray(raw.rows)) {
        throw new Error('Model response missing risk rows');
      }
      const content: RiskRegisterContent = {
        ...base,
        rows: asRows(raw.rows).map((row, index) => ({
          id: asString(row.id, code('R', index)),
          risk: asString(row.risk),
          description: asString(row.description),
          likelihood: asString(row.likelihood, 'Medium'),
          impact: asString(row.impact, 'Medium'),
          mitigation: asString(row.mitigation),
          owner: asString(row.owner, 'TBD'),
          status: asString(row.status, 'Open'),
        })),
      };
      return content;
    }
    default:
      throw new Error(`Unsupported output type: ${type}`);
  }
}

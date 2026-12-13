export type View = 'overview' | 'documents' | 'assistant' | 'outputs';

export const NAV_ITEMS: Array<{
  id: View;
  label: string;
  hint: string;
}> = [
  { id: 'overview', label: 'Overview', hint: 'Project pulse' },
  { id: 'documents', label: 'Documents', hint: 'Upload & indexing' },
  { id: 'assistant', label: 'Assistant', hint: 'Grounded Q&A' },
  { id: 'outputs', label: 'Outputs', hint: 'Generated drafts' },
];

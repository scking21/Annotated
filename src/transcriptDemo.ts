export type TranscriptSegment = {
  id: string;
  start: number;
  end: number;
  text: string;
};

export type TranscriptSummary = {
  title: string;
  text: string;
  themes: string[];
};

export type TranscriptMatch = {
  start: number;
  end: number;
  segmentIds: string[];
  excerpt: string;
  reason: string;
};

export type DemoTranscriptAnalysis = {
  videoId: string | null;
  summary: TranscriptSummary;
  match: TranscriptMatch;
};

// This fixture is intentionally local. It gives a demo video something useful to show
// while the eventual transcript provider and AI endpoint remain disconnected.
export const DEMO_TRANSCRIPT: TranscriptSegment[] = [
  { id: 'intro', start: 0, end: 18, text: 'The biggest shift in startups is not a new category. It is how quickly a good idea can become something people can use.' },
  { id: 'ai-leverage', start: 18, end: 48, text: 'AI is compressing the distance between an idea and a working prototype. A small startup team can now test five ideas in the time it used to take to test one.' },
  { id: 'action', start: 48, end: 68, text: 'The interface between ideas and action is getting dramatically shorter. That changes who gets to participate in building companies.' },
  { id: 'taste', start: 68, end: 92, text: 'AI tools do not replace taste. They give founders more leverage to explore, compare, and keep the strongest idea in motion.' },
  { id: 'founders', start: 92, end: 126, text: 'A founder can take a rough startup idea, make a first version over a weekend, and learn from real users before raising a dollar.' },
  { id: 'best-use', start: 126, end: 150, text: 'The best use of AI is not asking it to make every decision. It is using it to remove the blank page and create momentum.' },
  { id: 'next-wave', start: 150, end: 176, text: 'The next wave of companies will be built by people who understand a customer deeply and use AI to move from insight to execution.' },
  { id: 'closing', start: 176, end: 212, text: 'You still need judgment, distribution, and persistence. But the path from a useful idea to a real product is now much shorter.' },
];

const STOP_WORDS = new Set(['a', 'about', 'and', 'at', 'find', 'for', 'i', 'in', 'me', 'of', 'on', 'part', 'the', 'to', 'want']);

const TERM_ALIASES: Record<string, string[]> = {
  ai: ['ai', 'artificial', 'intelligence', 'tools', 'leverage'],
  idea: ['idea', 'ideas', 'insight', 'prototype', 'concept'],
  startup: ['startup', 'startups', 'founder', 'founders', 'companies', 'company'],
  build: ['build', 'building', 'built', 'working', 'execution', 'product'],
};

export function formatTimestamp(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function parseYouTubeVideoId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
  return match?.[1] || null;
}

export function buildTimestampUrl(videoId: string, start: number, end: number): string {
  return `https://www.youtube.com/watch?v=${videoId}&start=${Math.floor(start)}&end=${Math.floor(end)}`;
}

function normalize(value: string): string[] {
  return value.toLowerCase().match(/[a-z0-9]+/g) || [];
}

function expandTerms(request: string): string[] {
  return [...new Set(normalize(request).filter((term) => !STOP_WORDS.has(term)).flatMap((term) => [term, ...(TERM_ALIASES[term] || [])]))];
}

export function summarizeTranscript(transcript: TranscriptSegment[]): TranscriptSummary {
  const words = transcript.flatMap((segment) => normalize(segment.text));
  const hasAI = words.includes('ai');
  const hasStartup = words.includes('startup') || words.includes('startups');
  const hasAction = words.includes('action') || words.includes('execution');

  return {
    title: 'AI is shortening the path from idea to action',
    text: `This conversation argues that ${hasAI ? 'AI is giving small teams more leverage to test ideas and build prototypes quickly' : 'new tools are changing how teams build'}. ${hasStartup ? 'For startups, the advantage is turning customer insight into a working product sooner.' : ''} ${hasAction ? 'The speaker still puts judgment, taste, and persistence at the center of execution.' : ''}`.trim(),
    themes: ['AI leverage', 'Startup ideas', 'From insight to execution'],
  };
}

export function findTranscriptMatch(transcript: TranscriptSegment[], request: string): TranscriptMatch {
  const terms = expandTerms(request);
  const scored = transcript.map((segment) => {
    const segmentTerms = new Set(normalize(segment.text));
    const score = terms.reduce((total, term) => total + (segmentTerms.has(term) ? 1 : 0), 0);
    return { segment, score };
  });
  const best = scored.reduce((winner, current) => current.score > winner.score ? current : winner, scored[0]);
  const bestIndex = transcript.findIndex((segment) => segment.id === best.segment.id);
  const includePrevious = bestIndex > 0 && best.score < 2;
  const selected = transcript.slice(includePrevious ? bestIndex - 1 : bestIndex, bestIndex + 1);
  const matchedTerms = terms.filter((term) => normalize(selected.map((segment) => segment.text).join(' ')).includes(term));

  return {
    start: selected[0].start,
    end: selected[selected.length - 1].end,
    segmentIds: selected.map((segment) => segment.id),
    excerpt: selected.map((segment) => segment.text).join(' '),
    reason: matchedTerms.length ? `Matched the transcript to ${matchedTerms.slice(0, 3).join(', ')}.` : 'Selected the strongest nearby idea in the demo transcript.',
  };
}

export function analyzeDemoTranscript(videoUrl: string, request: string): DemoTranscriptAnalysis {
  return {
    videoId: parseYouTubeVideoId(videoUrl),
    summary: summarizeTranscript(DEMO_TRANSCRIPT),
    match: findTranscriptMatch(DEMO_TRANSCRIPT, request),
  };
}

'use client';

import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  AudioLines,
  BadgeCheck,
  Check,
  ChevronDown,
  CirclePlay,
  FileText,
  Globe2,
  Highlighter,
  Image as ImageIcon,
  Link2,
  Menu,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Pause,
  Podcast,
  Play,
  Radio,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Upload,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
const neonSource = '/annotated-neon-source.png';

type SidebarTab = 'clip' | 'library' | 'feed';
type CaptureMode = 'video' | 'text' | 'audio' | 'screenshot';
type AuthProvider = 'X' | 'Google' | null;
type SourceKind = 'current' | 'youtube' | 'news' | 'podcast' | 'screenshot';

const MAX_CLIP_SECONDS = 90;
const YOUTUBE_OUTPUT_HEIGHT = 240;

const sourceUrl = 'https://www.youtube.com/watch?v=annotated-demo';

const journey = [
  ['01', 'Sign up with X or Google', 'A focused start. No email/password flow.'],
  ['02', 'Pick a source', 'Paste a URL or use the page already open.'],
  ['03', 'Choose what to clip', 'Set the moment or highlight the passage.'],
  ['04', 'Generate the clip & landing page', 'Create a public landing page that keeps the source attached.'],
  ['05', 'Answer the prompt + add commentary', 'Respond in text, record audio, or attach an audio file.'],
  ['06', 'Browse X', 'Follow people, discover annotations, and leave comments.'],
];

const sourceDefaults: Record<SourceKind, string> = {
  current: 'https://www.youtube.com/watch?v=annotated-demo',
  youtube: 'https://www.youtube.com/watch?v=annotated-demo',
  news: 'https://www.theverge.com/annotated-demo',
  podcast: 'https://podcasts.apple.com/us/podcast/annotated-demo/id123456789',
  screenshot: 'https://www.youtube.com/watch?v=annotated-demo',
};

const sourcePickerOptions: Array<{ kind: SourceKind; label: string }> = [
  { kind: 'current', label: 'Current tab' },
  { kind: 'youtube', label: 'YouTube' },
  { kind: 'news', label: 'News' },
  { kind: 'podcast', label: 'Podcast' },
  { kind: 'screenshot', label: 'Screenshot' },
];

const sources = [
  { icon: <CirclePlay size={18} />, label: 'YouTube', detail: 'Up to 90s · 240p', tone: 'rose' },
  { icon: <FileText size={18} />, label: 'News articles', detail: 'Highlight + metadata', tone: 'blue' },
  { icon: <Podcast size={18} />, label: 'Podcasts', detail: 'Up to 90 seconds · Apple + Spotify', tone: 'lavender' },
  { icon: <ImageIcon size={18} />, label: 'Screenshots', detail: 'Capture a visible region · source attached', tone: 'sky' },
];

export default function App() {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('clip');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('video');
  const [commentary, setCommentary] = useState('This is the moment worth keeping.');
  const [isRecording, setIsRecording] = useState(false);
  const [published, setPublished] = useState(false);
  const [followed, setFollowed] = useState(false);
  const [claimFiled, setClaimFiled] = useState(false);
  const [claimDialogOpen, setClaimDialogOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState(['The context around this is so good.']);
  const [userPrompt, setUserPrompt] = useState('What should someone notice about this moment?');
  const [audioFileName, setAudioFileName] = useState('');
  const [sourceKind, setSourceKind] = useState<SourceKind>('youtube');
  const [sourceDraft, setSourceDraft] = useState(sourceUrl);
  const [clipStart, setClipStart] = useState('0:14');
  const [clipEnd, setClipEnd] = useState('1:02');
  const [clipGenerated, setClipGenerated] = useState(false);
  const [screenshotCaptured, setScreenshotCaptured] = useState(false);
  const [demoStep, setDemoStep] = useState(1);
  const [shareToX, setShareToX] = useState(true);
  const [sharedToX, setSharedToX] = useState(false);
  const [authProvider, setAuthProvider] = useState<AuthProvider>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const publishCommentary = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!commentary.trim()) return;
    setPublished(true);
    setClipGenerated(true);
  };

  const runDemoStep = (step: number) => {
    setDemoStep(step);
    if (step === 1) setAuthOpen(true);
    if (step === 2) {
      setSidebarTab('clip');
      setSourceKind('youtube');
    }
    if (step === 3) {
      setSidebarTab('clip');
      setCaptureMode(sourceKind === 'podcast' ? 'audio' : sourceKind === 'news' ? 'text' : 'video');
    }
    if (step === 4) {
      setSidebarTab('clip');
      setClipGenerated(true);
    }
    if (step === 5) setSidebarTab('clip');
    if (step === 6) {
      setSidebarTab('feed');
      document.getElementById('feed')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!comment.trim()) return;
    setComments((current) => [comment.trim(), ...current]);
    setComment('');
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Annotated home">
          <span className="brand-mark">a</span>
          <span>annotated<span className="brand-dot">.</span></span>
        </a>
        <nav className={`site-nav ${mobileMenu ? 'site-nav-open' : ''}`}>
          <a href="#how-it-works" onClick={() => setMobileMenu(false)}>How it works</a>
          <a href="#sources" onClick={() => setMobileMenu(false)}>Sources</a>
          <a href="#feed" onClick={() => setMobileMenu(false)}>Community</a>
        </nav>
        <div className="header-actions">
          <button className="header-link" onClick={() => setAuthOpen(true)}>Sign in</button>
          <button className="header-cta" onClick={() => setAuthOpen(true)}>Add to Chrome <ArrowUpRight size={15} /></button>
        </div>
        <button className="mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">
          {mobileMenu ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-pulse" /> YOUR THOUGHTS, IN CONTEXT</div>
            <h1>Clip the moment.<br /><em>Add what you see.</em></h1>
            <p className="hero-lede">Annotated is the Chrome sidebar for saving the ideas that move you — then making them yours.</p>
            <div className="hero-actions">
              <button className="button button-dark" onClick={() => setAuthOpen(true)}>Add Annotated to Chrome <ArrowUpRight size={16} /></button>
              <a className="text-link" href="#demo" onClick={() => setDemoStep(1)}>Run the 6-step demo <ArrowUpRight size={15} /></a>
            </div>
            <div className="hero-proof">
              <span className="proof-icons"><CirclePlay size={14} /><FileText size={14} /><Radio size={14} /></span>
              <span>One sidebar for video, text, audio, and the thoughts in between.</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-image-wash" />
            <img className="hero-image" src={neonSource} alt="A neon-lit moment ready to annotate" />
            <div className="hero-glow hero-glow-one" />
            <div className="hero-glow hero-glow-two" />
            <div className="floating-label floating-label-top"><Sparkles size={13} /> Keep the good part</div>
            <div className="floating-label floating-label-bottom"><Link2 size={13} /> Source always attached</div>
            <ChromeSidebar
              activeTab={sidebarTab}
              setActiveTab={setSidebarTab}
              captureMode={captureMode}
              setCaptureMode={setCaptureMode}
              commentary={commentary}
              setCommentary={setCommentary}
              userPrompt={userPrompt}
              setUserPrompt={setUserPrompt}
              isRecording={isRecording}
              setIsRecording={setIsRecording}
              audioFileName={audioFileName}
              setAudioFileName={setAudioFileName}
              sourceKind={sourceKind}
              setSourceKind={setSourceKind}
              sourceDraft={sourceDraft}
              setSourceDraft={setSourceDraft}
              clipStart={clipStart}
              setClipStart={setClipStart}
              clipEnd={clipEnd}
              setClipEnd={setClipEnd}
              clipGenerated={clipGenerated}
              setClipGenerated={setClipGenerated}
              screenshotCaptured={screenshotCaptured}
              setScreenshotCaptured={setScreenshotCaptured}
              published={published}
              onPublish={publishCommentary}
              shareToX={shareToX}
              setShareToX={setShareToX}
              sharedToX={sharedToX}
              setSharedToX={setSharedToX}
              followed={followed}
              setFollowed={setFollowed}
              claimFiled={claimFiled}
              setClaimFiled={setClaimFiled}
              claimDialogOpen={claimDialogOpen}
              setClaimDialogOpen={setClaimDialogOpen}
            />
          </div>
        </section>

        <section className="signal-strip" aria-label="Product promises">
          <div><span className="signal-number">01</span><strong>Clip anywhere</strong><span>From the tab you’re already in.</span></div>
          <div><span className="signal-number">02</span><strong>Say what you mean</strong><span>Text or recorded commentary.</span></div>
          <div><span className="signal-number">03</span><strong>Share the context</strong><span>Every page points back to source.</span></div>
        </section>

        <DemoWalkthrough activeStep={demoStep} onRunStep={runDemoStep} clipGenerated={clipGenerated} published={published} sharedToX={sharedToX} authProvider={authProvider} />

        <section className="section-block demo-video-section" id="demo-video" aria-labelledby="demo-video-heading">
          <div className="demo-video-copy">
            <div className="eyebrow">SEE IT END TO END</div>
            <h2 id="demo-video-heading">The full six-step walkthrough,<br /><em>in under a minute.</em></h2>
            <p>A hosted screen recording of the sidebar in motion — from sign-in to a live landing page and conversation on X.</p>
            <button className="button button-dark" onClick={() => setAuthOpen(true)}>Add Annotated to Chrome <ArrowUpRight size={16} /></button>
          </div>
          <div className="demo-video-frame">
            <video className="demo-video" controls playsInline poster={neonSource} preload="metadata" aria-label="Annotated six-step user journey demo">
              <source src="/annotated-six-step-demo.mp4" type="video/mp4" />
              Your browser does not support embedded video. <a href="/annotated-six-step-demo.mp4">Download the demo</a>.
            </video>
          </div>
        </section>

        <section className="section-block sources-section" id="sources">
          <div className="section-intro">
            <div className="eyebrow">THE SOURCE STAYS IN FRAME</div>
            <h2>Save the signal,<br /><em>not the whole internet.</em></h2>
            <p>Keep a precise moment from the places you already read, watch, and listen — with a link back to where it started.</p>
          </div>
          <div className="source-grid">
            {sources.map((source) => <div className={`source-card ${source.tone}`} key={source.label}>
              <div className="source-icon">{source.icon}</div>
              <div><h3>{source.label}</h3><p>{source.detail}</p></div>
              <ArrowUpRight className="source-arrow" size={16} />
            </div>)}
          </div>
        </section>

        <section className="section-block journey-section" id="how-it-works">
          <div className="journey-heading">
            <div className="eyebrow">SIX STEPS, ONE PRODUCT</div>
            <h2>From <em>“wait, that’s good”</em><br />to a point of view.</h2>
          </div>
          <div className="journey-grid">
            {journey.map(([number, title, detail]) => <div className="journey-step" key={number}>
              <span className="journey-number">{number}</span>
              <div><h3>{title}</h3><p>{detail}</p></div>
            </div>)}
          </div>
        </section>

        <section className="section-block feed-section" id="feed">
          <div className="feed-copy">
            <div className="eyebrow">A PUBLIC HOME FOR YOUR POV</div>
            <h2>Every clip is a<br /><em>conversation starter.</em></h2>
            <p>Publish a landing page that keeps your annotation, the original source, and the people who want to talk about it in the same place.</p>
            <div className="feed-stats"><span><strong>90s</strong> max clip</span><span><strong>240p</strong> video output</span><span><strong>∞</strong> context</span></div>
          </div>
          <AnnotationCard
            followed={followed}
            setFollowed={setFollowed}
            claimFiled={claimFiled}
            setClaimFiled={setClaimFiled}
            comments={comments}
            comment={comment}
            setComment={setComment}
            onSubmitComment={submitComment}
            sharedToX={sharedToX}
            setSharedToX={setSharedToX}
          />
        </section>

        <SourceCoverage />

        <section className="final-cta">
          <div className="final-cta-orb" />
          <div className="eyebrow">THE INTERNET, WITH CONTEXT</div>
          <h2>Make the moment<br /><em>mean more.</em></h2>
          <button className="button button-light" onClick={() => setAuthOpen(true)}>Add to Chrome <ArrowUpRight size={16} /></button>
          <span className="cta-note">Free to start · X or Google sign in</span>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand" href="#top"><span className="brand-mark">a</span><span>annotated<span className="brand-dot">.</span></span></a>
        <span>Clip less. Notice more.</span>
        <div><a href="https://annotated.lovable.app/" target="_blank" rel="noreferrer">The bounty <ArrowUpRight size={13} /></a><a href="#feed">Community <ArrowUpRight size={13} /></a></div>
      </footer>

      {authOpen && <AuthModal provider={authProvider} setProvider={setAuthProvider} onClose={() => setAuthOpen(false)} />}
    </div>
  );
}

function DemoWalkthrough({ activeStep, onRunStep, clipGenerated, published, sharedToX, authProvider }: { activeStep: number; onRunStep: (step: number) => void; clipGenerated: boolean; published: boolean; sharedToX: boolean; authProvider: AuthProvider }) {
  const [number, title, detail] = journey[activeStep - 1];
  const statuses = [
    authProvider ? `Signed in with ${authProvider}` : 'Choose X or Google',
    'Current tab, URL, or source type',
    'Set boundaries or highlight text',
    clipGenerated ? 'Public landing page ready' : 'Ready to generate',
    published ? 'Commentary published' : 'Text, recording, or audio file',
    sharedToX ? 'Posted to X · comments open' : 'Browse, follow, and comment',
  ];

  return <section className="demo-section" id="demo" aria-labelledby="demo-heading">
    <div className="demo-heading">
      <div className="eyebrow">LIVE DEMO WALKTHROUGH</div>
      <h2 id="demo-heading">Six steps,<br /><em>one product.</em></h2>
      <p>Use the numbered controls to walk through the same journey a user takes in the sidebar, from sign-in to a conversation on X.</p>
    </div>
    <div className="demo-panel">
      <div className="demo-step-nav" aria-label="Demo steps">
        {journey.map(([stepNumber, stepTitle], index) => <button type="button" key={stepNumber} className={activeStep === index + 1 ? 'active' : ''} onClick={() => onRunStep(index + 1)}><span>{stepNumber}</span><strong>{stepTitle}</strong></button>)}
      </div>
      <div className="demo-stage">
        <div className="demo-stage-kicker"><span>STEP {number} / 06</span><span className="demo-live-dot">LIVE DEMO</span></div>
        <h3>{title}</h3>
        <p>{detail}</p>
        <div className="demo-status"><Check size={13} /><span>{statuses[activeStep - 1]}</span></div>
        <div className="demo-stage-actions">
          <button type="button" className="demo-primary-action" onClick={() => onRunStep(activeStep)}>{activeStep === 1 ? 'Open X / Google sign in' : activeStep === 2 ? 'Pick a source' : activeStep === 3 ? 'Choose clip boundaries' : activeStep === 4 ? (clipGenerated ? 'View landing page state' : 'Generate clip & landing page') : activeStep === 5 ? 'Add commentary' : 'Browse X feed'} <ArrowUpRight size={14} /></button>
          {activeStep < 6 && <button type="button" className="demo-next-action" onClick={() => onRunStep(activeStep + 1)}>Next step <ArrowUpRight size={13} /></button>}
        </div>
      </div>
    </div>
  </section>;
}

function ChromeSidebar({
  activeTab,
  setActiveTab,
  captureMode,
  setCaptureMode,
  commentary,
  setCommentary,
  userPrompt,
  setUserPrompt,
  isRecording,
  setIsRecording,
  audioFileName,
  setAudioFileName,
  sourceKind,
  setSourceKind,
  sourceDraft,
  setSourceDraft,
  clipStart,
  setClipStart,
  clipEnd,
  setClipEnd,
  clipGenerated,
  setClipGenerated,
  screenshotCaptured,
  setScreenshotCaptured,
  published,
  onPublish,
  shareToX,
  setShareToX,
  sharedToX,
  setSharedToX,
  followed,
  setFollowed,
  claimFiled,
  setClaimFiled,
  claimDialogOpen,
  setClaimDialogOpen,
}: {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;
  captureMode: CaptureMode;
  setCaptureMode: (mode: CaptureMode) => void;
  commentary: string;
  setCommentary: (value: string) => void;
  userPrompt: string;
  setUserPrompt: (value: string) => void;
  isRecording: boolean;
  setIsRecording: (value: boolean) => void;
  audioFileName: string;
  setAudioFileName: (value: string) => void;
  sourceKind: SourceKind;
  setSourceKind: (value: SourceKind) => void;
  sourceDraft: string;
  setSourceDraft: (value: string) => void;
  clipStart: string;
  setClipStart: (value: string) => void;
  clipEnd: string;
  setClipEnd: (value: string) => void;
  clipGenerated: boolean;
  setClipGenerated: (value: boolean) => void;
  screenshotCaptured: boolean;
  setScreenshotCaptured: (value: boolean) => void;
  published: boolean;
  onPublish: (event: FormEvent<HTMLFormElement>) => void;
  shareToX: boolean;
  setShareToX: (value: boolean) => void;
  sharedToX: boolean;
  setSharedToX: (value: boolean) => void;
  followed: boolean;
  setFollowed: (value: boolean) => void;
  claimFiled: boolean;
  setClaimFiled: (value: boolean) => void;
  claimDialogOpen: boolean;
  setClaimDialogOpen: (value: boolean) => void;
}) {
  return <div className="chrome-sidebar">
    <div className="sidebar-chrome-bar"><div className="sidebar-brand"><span className="sidebar-brand-mark">a</span> annotated</div><div className="sidebar-window-actions"><span /><span /><span /></div></div>
    <div className="sidebar-context"><div className="context-favicon"><Globe2 size={14} /></div><div><strong>{sourceKind === 'current' ? 'Current tab' : sourceKind === 'youtube' ? 'YouTube' : sourceKind === 'news' ? 'News article' : sourceKind === 'podcast' ? 'Podcast episode' : 'Screenshot'}</strong><span>{sourceDraft.replace(/^https?:\/\//, '').slice(0, 29)}...</span></div><ChevronDown size={13} /></div>
    <div className="sidebar-source-picker">
      <span className="source-picker-label">PICK A SOURCE</span>
      <div className="source-picker-options">
        {sourcePickerOptions.map(({ kind, label }) => <button type="button" key={kind} className={sourceKind === kind ? 'active' : ''} onClick={() => { setSourceKind(kind); setSourceDraft(sourceDefaults[kind]); if (kind === 'podcast') setCaptureMode('audio'); if (kind === 'news') setCaptureMode('text'); if (kind === 'youtube' || kind === 'current') setCaptureMode('video'); if (kind === 'screenshot') setCaptureMode('screenshot'); }}>{label}</button>)}
      </div>
      <label className="source-url-field"><span>URL OR CURRENT PAGE</span><input value={sourceDraft} onChange={(event) => setSourceDraft(event.target.value)} aria-label="Paste a source URL" /></label>
    </div>
    <div className="sidebar-tabs">{(['clip', 'library', 'feed'] as SidebarTab[]).map((tab) => <button className={activeTab === tab ? 'active' : ''} key={tab} onClick={() => setActiveTab(tab)}>{tab === 'clip' ? 'Clip' : tab === 'library' ? 'Library' : 'Feed'}{tab === 'feed' && <span className="tab-dot" />}</button>)}</div>

    {activeTab === 'clip' && <div className="sidebar-content">
      <div className="sidebar-intro"><div><span className="mini-eyebrow">CAPTURE THIS MOMENT</span><h3>Make it yours.</h3></div><Sparkles size={17} /></div>
      <div className="capture-modes">{(['video', 'audio', 'text', 'screenshot'] as CaptureMode[]).map((mode) => <button key={mode} className={captureMode === mode ? 'active' : ''} onClick={() => setCaptureMode(mode)}>{mode === 'video' ? <Video size={14} /> : mode === 'text' ? <Highlighter size={14} /> : mode === 'audio' ? <AudioLines size={14} /> : <ImageIcon size={14} />}{mode}</button>)}</div>
      {captureMode === 'video' && <>
        <div className="sidebar-media-preview"><img src={neonSource} alt="Selected video moment" /><div className="media-overlay" /><button className="media-play"><Play size={15} fill="currentColor" /></button><span className="media-time">0:14 → 1:02</span><span className="media-badge">240p</span></div>
        <div className="clip-control-row"><span>Clip length</span><strong>48 sec <ChevronDown size={12} /></strong></div>
        <div className="clip-range"><span /><span /><span /></div>
        <div className="clip-time-fields"><label>START<input value={clipStart} onChange={(event) => setClipStart(event.target.value)} aria-label="Clip start" /></label><span>→</span><label>END<input value={clipEnd} onChange={(event) => setClipEnd(event.target.value)} aria-label="Clip end" /></label></div>
        <div className="constraint-note"><Check size={12} /> Max {MAX_CLIP_SECONDS} seconds · YouTube output locked to {YOUTUBE_OUTPUT_HEIGHT}p</div>
      </>}
      {captureMode === 'text' && <div className="text-capture"><Highlighter size={17} /><p>“The best ideas are the ones you can finally act on.”</p><span>Highlighted passage · current page</span></div>}
      {captureMode === 'audio' && <>
        <div className="audio-source-row"><Podcast size={15} /><span>Podcast source</span><select aria-label="Podcast source"><option>Apple Podcasts</option><option>Spotify</option></select></div>
        <div className="audio-capture"><button onClick={() => setIsRecording(!isRecording)} className={isRecording ? 'recording' : ''}>{isRecording ? <Pause size={17} /> : <Mic size={17} />}</button><div><strong>{isRecording ? 'Recording commentary...' : 'Choose a 90-second audio clip'}</strong><span>{isRecording ? 'Tap to pause' : '0:14 → 1:30 · max 90 seconds'}</span></div><span className="audio-wave"><i /><i /><i /><i /><i /></span></div>
        <div className="audio-clip-range"><span /><span /><span /></div>
        <div className="clip-time-fields"><label>START<input value={clipStart} onChange={(event) => setClipStart(event.target.value)} aria-label="Audio clip start" /></label><span>→</span><label>END<input value={clipEnd} onChange={(event) => setClipEnd(event.target.value)} aria-label="Audio clip end" /></label></div>
        <div className="constraint-note"><Check size={12} /> Apple Podcasts + Spotify clips stay linked to the source</div>
      </>}
      {captureMode === 'screenshot' && <div className="screenshot-capture"><ImageIcon size={18} /><div><strong>Capture the visible region</strong><span>Screenshot with the current page URL attached</span></div><button type="button" onClick={() => setScreenshotCaptured(!screenshotCaptured)}>{screenshotCaptured ? <><Check size={13} /> Captured</> : <><Share2 size={13} /> Capture</>}</button></div>}
      <button type="button" className={`generate-button ${clipGenerated ? 'generated' : ''}`} onClick={() => setClipGenerated(true)}>{clipGenerated ? <><Check size={13} /> Public landing page ready</> : <><Sparkles size={13} /> Generate clip &amp; landing page</>}</button>
      {clipGenerated && <div className="generated-note"><BadgeCheck size={12} /> Source attached · public annotation ready to share</div>}
      <form className="commentary-box" onSubmit={onPublish}>
        <div className="commentary-heading"><span>YOUR COMMENTARY</span><button type="button" onClick={() => setCommentary('')}>Clear</button></div>
        <label className="prompt-field"><span>USER PROMPT</span><input value={userPrompt} onChange={(event) => setUserPrompt(event.target.value)} aria-label="User prompt" /></label>
        <textarea value={commentary} onChange={(event) => setCommentary(event.target.value)} aria-label="Your commentary" />
        <div className="commentary-actions"><button type="button" className={`record-button ${isRecording ? 'recording' : ''}`} onClick={() => setIsRecording(!isRecording)}><Mic size={13} /> {isRecording ? 'Recording' : 'Record audio'}</button><label className="record-button upload-button"><Upload size={13} /> {audioFileName || 'Attach audio'}<input type="file" accept="audio/*" onChange={(event) => setAudioFileName(event.target.files?.[0]?.name ?? '')} /></label><button className="publish-button" type="submit">{published ? <><Check size={13} /> Published</> : <>Publish <ArrowUpRight size={13} /></>}</button></div>
        <div className="share-row"><label><input type="checkbox" checked={shareToX} onChange={(event) => setShareToX(event.target.checked)} /> Post this annotation to X</label><button type="button" className="x-share-button" onClick={() => setSharedToX(!sharedToX)}><X size={12} /> {sharedToX ? 'Posted to X' : 'Post to X'}</button></div>
      </form>
      <a className="sidebar-source-link" href={sourceDraft || sourceUrl} target="_blank" rel="noreferrer"><Link2 size={13} /> Always link to source <ArrowUpRight size={12} /></a>
      <div className="sidebar-claim-block">
        <button className={`sidebar-claim-button ${claimFiled ? 'filed' : ''}`} type="button" onClick={() => setClaimDialogOpen(true)} aria-haspopup="dialog"><ShieldAlert size={13} /> {claimFiled ? 'Claim filed' : 'File a claim'}</button>
        <span>Dispute fair use breaches on this annotation.</span>
      </div>
      {claimDialogOpen && <div className="sidebar-claim-dialog" role="dialog" aria-modal="true" aria-labelledby="sidebar-claim-title">
        <div className="sidebar-claim-dialog__head"><strong id="sidebar-claim-title">File a claim</strong><button type="button" onClick={() => setClaimDialogOpen(false)} aria-label="Close claim dialog"><X size={14} /></button></div>
        <p>Demo only — a production review form would collect your contact details and description of the fair-use breach.</p>
        <dl><dt>Original source</dt><dd>{sourceDraft || sourceUrl}</dd><dt>Annotation</dt><dd>{clipGenerated ? 'Public landing page ready' : 'Generated from this sidebar'}</dd></dl>
        <button type="button" className="sidebar-claim-submit" onClick={() => { setClaimFiled(true); setClaimDialogOpen(false); }}>Submit demo claim</button>
      </div>}
    </div>}

    {activeTab === 'library' && <div className="sidebar-content library-content"><div className="sidebar-intro"><div><span className="mini-eyebrow">YOUR LIBRARY</span><h3>Keep the signal.</h3></div><Search size={17} /></div><LibraryItem type="video" title="The moment worth keeping" source="youtube.com · 48 sec" image /><LibraryItem type="text" title="A note on attention" source="current page · highlighted" /><LibraryItem type="audio" title="Why this resonated" source="annotated audio · 32 sec" /><button className="sidebar-outline-button"><SquarePen size={14} /> Add from a URL</button></div>}

    {activeTab === 'feed' && <div className="sidebar-content feed-sidebar-content"><div className="sidebar-intro"><div><span className="mini-eyebrow">PUBLIC FEED</span><h3>What people noticed.</h3></div><Users size={17} /></div><MiniFeedItem initials="JC" name="Jason Calacanis" title="The moment worth keeping" color="orange" /><MiniFeedItem initials="LK" name="Lina Khan" title="This is the part worth sitting with." color="blue" /><MiniFeedItem initials="DF" name="David Friedberg" title="Context compounds." color="purple" /><button className={`sidebar-follow-button ${followed ? 'followed' : ''}`} onClick={() => setFollowed(!followed)}>{followed ? <><Check size={13} /> Following</> : <>Follow your people <ArrowUpRight size={13} /></>}</button></div>}
  </div>;
}

function LibraryItem({ type, title, source, image = false }: { type: CaptureMode; title: string; source: string; image?: boolean }) {
  return <a href={sourceUrl} target="_blank" rel="noreferrer" className="library-item"><div className={`library-thumb ${type}`}>{image ? <img src={neonSource} alt="" /> : type === 'text' ? <Highlighter size={15} /> : <AudioLines size={15} />}</div><div><strong>{title}</strong><span>{source}</span></div><ArrowUpRight size={13} /></a>;
}

function MiniFeedItem({ initials, name, title, color }: { initials: string; name: string; title: string; color: string }) {
  return <div className="mini-feed-item"><div className={`mini-avatar ${color}`}>{initials}</div><div><strong>{name}</strong><span>{title}</span><small>2m ago · <MessageCircle size={11} /> 4</small></div><MoreHorizontal size={14} /></div>;
}

function SourceCoverage() {
  const [disputed, setDisputed] = useState<string | null>(null);
  const cases = [
    { id: 'youtube', label: 'YouTube', detail: '240p video · 0:14–1:02', url: 'https://www.youtube.com/watch?v=annotated-demo', icon: <CirclePlay size={15} />, tone: 'rose' },
    { id: 'x', label: 'X', detail: 'Post linked to x.com', url: 'https://x.com', icon: <X size={15} />, tone: 'ink' },
    { id: 'apple', label: 'Apple Podcasts', detail: 'Up to 90 seconds', url: 'https://podcasts.apple.com', icon: <Podcast size={15} />, tone: 'lavender' },
    { id: 'spotify', label: 'Spotify', detail: 'Up to 90 seconds', url: 'https://open.spotify.com', icon: <Radio size={15} />, tone: 'green' },
  ];

  return <section className="coverage-section" id="requirements">
    <div className="coverage-heading"><div className="eyebrow">SOURCE-SAFE BY DESIGN</div><h2>Every page keeps<br /><em>a way to speak up.</em></h2><p>Source links and fair-use dispute controls stay visible across video, social, and podcast annotations.</p></div>
    <div className="coverage-grid">{cases.map((item) => <article className="coverage-card" key={item.id}>
      <div className="coverage-card__top"><span className={`coverage-source-icon ${item.tone}`}>{item.icon}</span><div><strong>{item.label}</strong><span>{item.detail}</span></div></div>
      <a className="coverage-source-link" href={item.url} target="_blank" rel="noreferrer"><Link2 size={12} /> Always link to source <ArrowUpRight size={11} /></a>
      <span className="coverage-claim-hint">Dispute fair use breaches on this source.</span>
      <button className={`coverage-claim-button ${disputed === item.id ? 'disputed' : ''}`} aria-label={`File a claim to dispute fair use for ${item.label}`} onClick={() => setDisputed(disputed === item.id ? null : item.id)}><ShieldAlert size={13} /> {disputed === item.id ? 'Claim submitted' : 'File a claim'}</button>
    </article>)}</div>
  </section>;
}

function AnnotationCard({ followed, setFollowed, claimFiled, setClaimFiled, comments, comment, setComment, onSubmitComment, sharedToX, setSharedToX }: { followed: boolean; setFollowed: (value: boolean) => void; claimFiled: boolean; setClaimFiled: (value: boolean) => void; comments: string[]; comment: string; setComment: (value: string) => void; onSubmitComment: (event: FormEvent<HTMLFormElement>) => void; sharedToX: boolean; setSharedToX: (value: boolean) => void }) {
  return <article className="annotation-card">
    <div className="annotation-card-top"><div className="annotation-author"><div className="author-avatar">JC</div><div><strong>Jason Calacanis <BadgeCheck size={13} /></strong><span>@jason · 2 min ago</span></div></div><button className={`follow-button ${followed ? 'followed' : ''}`} onClick={() => setFollowed(!followed)}>{followed ? <><Check size={12} /> Following</> : <>Follow</>}</button></div>
    <div className="annotation-media"><img src={neonSource} alt="A saved neon-lit moment" /><div className="media-overlay" /><div className="annotation-media-copy"><span>ANNOTATED CLIP · 0:14 → 1:02</span><strong>The moment worth keeping.</strong></div><button className="annotation-play"><CirclePlay size={28} /></button></div>
    <div className="annotation-body"><div className="annotation-source-row"><a href={sourceUrl} target="_blank" rel="noreferrer"><Link2 size={13} /> youtube.com/watch?v=annotated-demo <ArrowUpRight size={12} /></a><span className="source-resolution">240p</span></div><p className="annotation-quote">“The interface between ideas and action is getting dramatically shorter.”</p><p className="annotation-commentary">The best ideas are the ones you can finally act on. This is the part I want to come back to.</p><div className="annotation-actions"><span><MessageCircle size={15} /> {comments.length + 3}</span><span><Zap size={15} /> 18</span><button onClick={() => setClaimFiled(!claimFiled)} className={claimFiled ? 'claim-filed' : ''}><ShieldAlert size={14} /> {claimFiled ? 'Claim filed' : 'File a claim'}</button></div><div className="annotation-claim-hint">Dispute fair use breaches on this annotation.</div><div className="x-conversation-row"><span><X size={13} /> X conversation · comments open</span><button onClick={() => setSharedToX(!sharedToX)}><Share2 size={12} /> {sharedToX ? 'Posted to X' : 'Post to X'}</button></div><div className="comment-thread">{comments.slice(0, 2).map((item, index) => <div className="thread-comment" key={`${item}-${index}`}><div className="thread-avatar">{index === 0 ? 'LK' : 'DF'}</div><div><strong>{index === 0 ? 'Lina Khan' : 'David Friedberg'}</strong><p>{item}</p></div></div>)}<form className="comment-form" onSubmit={onSubmitComment}><div className="thread-avatar self">a</div><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add to the conversation..." aria-label="Add to the conversation" /><button type="submit"><ArrowUpRight size={14} /></button></form></div></div>
  </article>;
}

function AuthModal({ provider, setProvider, onClose }: { provider: AuthProvider; setProvider: (provider: AuthProvider) => void; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}><div className="auth-modal"><button className="modal-close" onClick={onClose} aria-label="Close sign in"><X size={18} /></button><div className="auth-mark">a</div><div className="eyebrow">WELCOME TO ANNOTATED</div><h2>Keep the moment.</h2><p>Sign in to make a clip yours and share it with the people who get it.</p><div className="auth-options"><button onClick={() => setProvider('X')} className={provider === 'X' ? 'selected' : ''}><span className="auth-option-icon x-logo">X</span> Continue with X {provider === 'X' && <Check size={14} />}</button><button onClick={() => setProvider('Google')} className={provider === 'Google' ? 'selected' : ''}><span className="auth-option-icon google-logo">G</span> Continue with Google {provider === 'Google' && <Check size={14} />}</button></div><span className="auth-footnote">No email/password flow. Just your point of view.</span>{provider && <button className="auth-continue" onClick={onClose}>Continue as {provider} <ArrowUpRight size={14} /></button>}</div></div>;
}

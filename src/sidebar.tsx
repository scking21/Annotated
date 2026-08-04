import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronDown,
  CirclePlay,
  FileText,
  Globe2,
  Highlighter,
  Link2,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Pause,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import neonSource from './assets/annotated-neon-source.png';
import './index.css';

declare const chrome: any;

document.documentElement.style.setProperty('--extension-neon-image', `url(${neonSource})`);

type SidebarTab = 'clip' | 'library' | 'feed';
type CaptureMode = 'video' | 'text' | 'audio';

const fallbackSource = 'https://www.youtube.com/watch?v=annotated-demo';

function ExtensionApp() {
  const [activeTab, setActiveTab] = useState<SidebarTab>('clip');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('video');
  const [sourceUrl, setSourceUrl] = useState(fallbackSource);
  const [sourceTitle, setSourceTitle] = useState('Current tab');
  const [selection, setSelection] = useState('The best ideas are the ones you can finally act on.');
  const [commentary, setCommentary] = useState('This is the moment worth keeping.');
  const [isRecording, setIsRecording] = useState(false);
  const [published, setPublished] = useState(false);
  const [followed, setFollowed] = useState(false);
  const [claimFiled, setClaimFiled] = useState(false);
  const [comment, setComment] = useState('');
  const [comments, setComments] = useState(['The context around this is so good.']);
  const [loadingSource, setLoadingSource] = useState(true);

  const hostLabel = useMemo(() => {
    try {
      return new URL(sourceUrl).hostname.replace(/^www\./, '');
    } catch {
      return 'current tab';
    }
  }, [sourceUrl]);

  const readActiveTab = async () => {
    setLoadingSource(true);
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      setLoadingSource(false);
      return;
    }
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.url && /^https?:/i.test(tab.url)) setSourceUrl(tab.url);
      if (tab?.title) setSourceTitle(tab.title);
      if (tab?.id && chrome.scripting) {
        try {
          const [result] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => window.getSelection?.()?.toString() || '',
          });
          if (result?.result) setSelection(result.result.trim());
        } catch {
          // Some protected pages do not allow active-tab selection reads.
        }
      }
    } finally {
      setLoadingSource(false);
    }
  };

  useEffect(() => {
    void readActiveTab();
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(['lastAnnotation']).then((data: any) => {
        if (data?.lastAnnotation?.commentary) {
          setCommentary(data.lastAnnotation.commentary);
          setPublished(true);
        }
      });
    }
  }, []);

  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!commentary.trim()) return;
    setPublished(true);
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ lastAnnotation: { commentary, sourceUrl, savedAt: Date.now() } });
    }
  };

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!comment.trim()) return;
    setComments((current) => [comment.trim(), ...current]);
    setComment('');
  };

  const openWebsite = () => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) chrome.tabs.create({ url: 'https://annotated.lovable.app/' });
  };

  return <div className="extension-page">
    <div className="chrome-sidebar extension-sidebar">
      <div className="sidebar-chrome-bar"><div className="sidebar-brand"><span className="sidebar-brand-mark">a</span> annotated</div><div className="extension-bar-actions"><button onClick={readActiveTab} aria-label="Refresh current tab"><RefreshCw size={13} className={loadingSource ? 'spin' : ''} /></button><button onClick={openWebsite} aria-label="Open Annotated website"><ArrowUpRight size={13} /></button></div></div>
      <div className="sidebar-context"><div className="context-favicon"><Globe2 size={14} /></div><div><strong>{loadingSource ? 'Reading current tab...' : sourceTitle}</strong><span>{hostLabel}</span></div><button className="context-refresh" onClick={readActiveTab} aria-label="Refresh source"><ChevronDown size={13} /></button></div>
      <div className="sidebar-tabs">{(['clip', 'library', 'feed'] as SidebarTab[]).map((tab) => <button className={activeTab === tab ? 'active' : ''} key={tab} onClick={() => setActiveTab(tab)}>{tab === 'clip' ? 'Clip' : tab === 'library' ? 'Library' : 'Feed'}{tab === 'feed' && <span className="tab-dot" />}</button>)}</div>

      {activeTab === 'clip' && <div className="sidebar-content extension-content">
        <div className="sidebar-intro"><div><span className="mini-eyebrow">CAPTURE THIS MOMENT</span><h3>Make it yours.</h3></div><Sparkles size={17} /></div>
        <div className="capture-modes">{(['video', 'text', 'audio'] as CaptureMode[]).map((mode) => <button key={mode} className={captureMode === mode ? 'active' : ''} onClick={() => setCaptureMode(mode)}>{mode === 'video' ? <Video size={14} /> : mode === 'text' ? <Highlighter size={14} /> : <AudioLines size={14} />}{mode}</button>)}</div>
        {captureMode === 'video' && <VideoCapture />}
        {captureMode === 'text' && <div className="text-capture"><Highlighter size={17} /><p>“{selection || 'Highlight a passage on the current page.'}”</p><span>Captured selection · {hostLabel}</span></div>}
        {captureMode === 'audio' && <div className="audio-capture"><button onClick={() => setIsRecording(!isRecording)} className={isRecording ? 'recording' : ''}>{isRecording ? <Pause size={17} /> : <Mic size={17} />}</button><div><strong>{isRecording ? 'Recording commentary...' : 'Record a 90-second thought'}</strong><span>{isRecording ? 'Tap to pause' : 'Tap to start'}</span></div><span className="audio-wave"><i /><i /><i /><i /><i /></span></div>}
        <form className="commentary-box" onSubmit={publish}>
          <div className="commentary-heading"><span>YOUR COMMENTARY</span><button type="button" onClick={() => setCommentary('')}>Clear</button></div>
          <textarea value={commentary} onChange={(event) => setCommentary(event.target.value)} aria-label="Your commentary" />
          <div className="commentary-actions"><button type="button" className={`record-button ${isRecording ? 'recording' : ''}`} onClick={() => setIsRecording(!isRecording)}><Mic size={13} /> {isRecording ? 'Recording' : 'Record audio'}</button><button className="publish-button" type="submit">{published ? <><Check size={13} /> Saved</> : <>Save clip <ArrowUpRight size={13} /></>}</button></div>
        </form>
        <a className="sidebar-source-link" href={sourceUrl} target="_blank" rel="noreferrer"><Link2 size={13} /> Always link to source <ArrowUpRight size={12} /></a>
        <div className="extension-signin-note"><span>Sign in with X or Google to publish publicly.</span><button onClick={openWebsite}>Open account <ArrowUpRight size={11} /></button></div>
      </div>}

      {activeTab === 'library' && <div className="sidebar-content library-content"><div className="sidebar-intro"><div><span className="mini-eyebrow">YOUR LIBRARY</span><h3>Keep the signal.</h3></div><Link2 size={17} /></div><LibraryItem title="The moment worth keeping" source={`${hostLabel} · 48 sec`} image /><LibraryItem title="A note on attention" source={`${hostLabel} · highlighted`} icon="text" /><LibraryItem title="Why this resonated" source="annotated audio · 32 sec" icon="audio" /><a className="sidebar-outline-button" href={sourceUrl} target="_blank" rel="noreferrer"><Link2 size={14} /> Open original source <ArrowUpRight size={12} /></a></div>}

      {activeTab === 'feed' && <div className="sidebar-content feed-sidebar-content"><div className="sidebar-intro"><div><span className="mini-eyebrow">PUBLIC FEED</span><h3>What people noticed.</h3></div><Users size={17} /></div><MiniFeedItem initials="JC" name="Jason Calacanis" title="The moment worth keeping" color="orange" /><MiniFeedItem initials="LK" name="Lina Khan" title="This is the part worth sitting with." color="blue" /><MiniFeedItem initials="DF" name="David Friedberg" title="Context compounds." color="purple" /><button className={`sidebar-follow-button ${followed ? 'followed' : ''}`} onClick={() => setFollowed(!followed)}>{followed ? <><Check size={13} /> Following</> : <>Follow your people <ArrowUpRight size={13} /></>}</button><div className="extension-annotation"><div className="extension-annotation-head"><strong>Shared annotation</strong><button onClick={() => setClaimFiled(!claimFiled)}><ShieldAlert size={12} /> {claimFiled ? 'Claim filed' : 'File a claim'}</button></div><p>“The interface between ideas and action is getting dramatically shorter.”</p><a href={sourceUrl} target="_blank" rel="noreferrer"><Link2 size={11} /> Original source <ArrowUpRight size={11} /></a><div className="extension-comments">{comments.slice(0, 2).map((item, index) => <div key={`${item}-${index}`}><span>{index === 0 ? 'LK' : 'DF'}</span><p>{item}</p></div>)}</div><form className="comment-form" onSubmit={submitComment}><div className="thread-avatar self">a</div><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add to the conversation..." aria-label="Add to the conversation" /><button type="submit"><MessageCircle size={13} /></button></form></div></div>}
    </div>
  </div>;
}

function VideoCapture() {
  return <><div className="sidebar-media-preview"><img src={neonSource} alt="Selected video moment" /><div className="media-overlay" /><button className="media-play" aria-label="Preview clip"><Play size={15} fill="currentColor" /></button><span className="media-time">0:14 → 1:02</span><span className="media-badge">240p</span></div><div className="clip-control-row"><span>Clip length</span><strong>48 sec <ChevronDown size={12} /></strong></div><div className="clip-range"><span /><span /><span /></div><div className="constraint-note"><Check size={12} /> Max 90 seconds · downscaled to 240p</div></>;
}

function LibraryItem({ title, source, image = false, icon }: { title: string; source: string; image?: boolean; icon?: 'text' | 'audio' }) {
  return <a href={fallbackSource} target="_blank" rel="noreferrer" className="library-item"><div className={`library-thumb ${icon || 'video'}`}>{image ? <img src={neonSource} alt="" /> : icon === 'text' ? <Highlighter size={15} /> : <AudioLines size={15} />}</div><div><strong>{title}</strong><span>{source}</span></div><ArrowUpRight size={13} /></a>;
}

function MiniFeedItem({ initials, name, title, color }: { initials: string; name: string; title: string; color: string }) {
  return <div className="mini-feed-item"><div className={`mini-avatar ${color}`}>{initials}</div><div><strong>{name}</strong><span>{title}</span><small>2m ago · <MessageCircle size={11} /> 4</small></div><MoreHorizontal size={14} /></div>;
}

createRoot(document.getElementById('extension-root')!).render(<ExtensionApp />);

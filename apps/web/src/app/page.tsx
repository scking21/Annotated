'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { Search, Bell, Plus, Bookmark, MessageCircle, MoreHorizontal, Command, X, Play, Share2, Highlighter, FileText, Home, Compass, Settings, ChevronDown, Clock3, Send, Sparkles } from 'lucide-react';

const supabase = typeof window === 'undefined'
  ? null
  : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });

const notes = [
  { name: 'Jason Calacanis', initials: 'JC', color: '#f5c9a9', time: '2m ago', text: 'The interface between ideas and action is getting dramatically shorter.', likes: 18 },
  { name: 'Lina Khan', initials: 'LK', color: '#cbd5e1', time: '18m ago', text: 'This is the part worth sitting with.', likes: 9 },
  { name: 'David Friedberg', initials: 'DF', color: '#d9c8f4', time: '42m ago', text: 'Context compounds. Save the original source.', likes: 6 },
];

type Profile = { displayName: string; initials: string; avatarUrl: string | null; email: string | null };

const profileText = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim() : null;

function resolveProfile(session: Session | null, preferredProvider: 'google' | 'x' | null): Profile {
  if (!session) return { displayName: 'User', initials: 'U', avatarUrl: null, email: null };
  const identities = session.user.identities || [];
  const preferredIdentity = identities.find((identity) => identity.provider === preferredProvider || (preferredProvider === 'x' && identity.provider === 'twitter'));
  const preferredData = (preferredIdentity?.identity_data || {}) as Record<string, unknown>;
  const linkedData = [...identities].reverse().map((identity) => (identity.identity_data || {}) as Record<string, unknown>);
  const userMetadata = (session.user.user_metadata || {}) as Record<string, unknown>;
  const candidates = [preferredData, userMetadata, ...linkedData];
  const providerHandle = preferredProvider === 'x' ? profileText(preferredData.user_name || preferredData.preferred_username || preferredData.username || preferredData.screen_name || userMetadata.user_name) : null;
  const displayName = providerHandle
    ? `@${providerHandle.replace(/^@/, '')}`
    : candidates.map((candidate) => profileText(candidate.full_name) || profileText(candidate.name) || profileText(candidate.user_name)).find(Boolean)
      || profileText(session.user.email?.split('@')[0])
      || 'User';
  const avatarUrl = candidates.map((candidate) => profileText(candidate.avatar_url) || profileText(candidate.picture) || profileText(candidate.profile_image_url_https)).find(Boolean) || null;
  const initialParts = displayName.replace(/^@/, '').split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const initials = initialParts.length > 1 ? initialParts.slice(0, 2).map((part) => part[0].toUpperCase()).join('') : initialParts[0]?.slice(0, 2).toUpperCase() || 'U';
  return { displayName, initials, avatarUrl, email: session.user.email || null };
}

function ProfileAvatar({ profile }: { profile: Profile }) {
  const [imageFailed, setImageFailed] = useState(false);
  return profile.avatarUrl && !imageFailed
    ? <img src={profile.avatarUrl} alt="" onError={() => setImageFailed(true)} />
    : <>{profile.initials}</>;
}

export default function App() {
  const [active, setActive] = useState('Library');
  const [showCommand, setShowCommand] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [selectedNote, setSelectedNote] = useState(0);
  const [liked, setLiked] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [clipUrl, setClipUrl] = useState('');
  const [reply, setReply] = useState('');
  const [discussionNotes, setDiscussionNotes] = useState(notes);
  const [clipAdded, setClipAdded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authProvider, setAuthProvider] = useState<'google' | 'x' | null>(null);

  const isSignedIn = Boolean(session);
  const profile = resolveProfile(session, authProvider);

  const openAuthModal = () => {
    setShowProfileMenu(false);
    setAuthError('');
    setShowAuthModal(true);
  };

  const signInWithProvider = async (provider: 'google' | 'x') => {
    if (!supabase) return;
    setAuthBusy(true);
    setAuthError('');
    localStorage.setItem('annotated-auth-provider', provider);
    setAuthProvider(provider);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
    });
    if (error) {
      setAuthError(error.message);
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    if (session && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('annotated-auth-provider');
    setSession(null);
    setAuthProvider(null);
    setShowProfileMenu(false);
  };

  useEffect(() => {
    const stored = localStorage.getItem('annotated-auth-provider');
    if (stored === 'google' || stored === 'x') setAuthProvider(stored);
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowCommand(false);
        setShowComposer(false);
        setShowProfileMenu(false);
        setShowAuthModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const submitReply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = reply.trim();
    if (!text) return;
    setDiscussionNotes([{ name: profile.displayName, initials: profile.initials, color: '#f5c9a9', time: 'now', text, likes: 0 }, ...discussionNotes]);
    setReply('');
    setSelectedNote(0);
  };

  const submitClip = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!clipUrl.trim()) return;
    setShowComposer(false);
    setClipUrl('');
    setClipAdded(true);
  };

  return <div className="shell">
    <header className="topbar">
      <div className="wordmark"><span className="logo">a</span><span>annotated<span className="orange">.</span></span></div>
      <button className="global-search" onClick={() => setShowCommand(true)} aria-label="Search your library"><Search size={16}/><span>Search your library</span><kbd><Command size={11}/> K</kbd></button>
      <div className="top-actions"><button aria-label="Notifications"><Bell size={17}/></button>{isSignedIn ? <div className="account-wrap"><button className="user-avatar" aria-label={`Open ${profile.displayName} profile`} onClick={() => setShowProfileMenu(!showProfileMenu)}><ProfileAvatar key={profile.avatarUrl || profile.displayName} profile={profile} /></button><button className="user-name" onClick={() => setShowProfileMenu(!showProfileMenu)}>{profile.displayName} <ChevronDown size={14}/></button>{showProfileMenu && <div className="account-menu"><div className="account-menu-heading">{profile.displayName}</div><div className="account-menu-email">{profile.email || 'Your Annotated account'}</div><button onClick={signOut}>Sign out</button></div>}</div> : <button className="sign-in-trigger" onClick={openAuthModal}>Sign in</button>}</div>
    </header>
    {!isSignedIn ? <main className="signed-out-state"><div className="signed-out-card"><div className="signed-out-mark">a</div><p className="eyebrow">YOUR LIBRARY</p><h1>Sign in to see your clips.</h1><p>Keep your highlights, notes, and conversations in one place.</p><button className="primary" onClick={openAuthModal}>Sign in</button></div></main> : <div className="app-body">
      <aside className="nav-rail">
        <div className="rail-group">
          <RailItem icon={<Home size={17}/>} label="Home" active={active === 'Home'} onClick={() => setActive('Home')} />
          <RailItem icon={<Compass size={17}/>} label="Discover" active={active === 'Discover'} onClick={() => setActive('Discover')} />
          <RailItem icon={<Bookmark size={17}/>} label="Library" active={active === 'Library'} onClick={() => setActive('Library')} badge="24" />
        </div>
        <div className="rail-divider" />
        <p className="nav-label">YOUR COLLECTIONS</p>
        <RailItem icon={<FileText size={16}/>} label="Ideas" active={active === 'Ideas'} onClick={() => setActive('Ideas')} />
        <RailItem icon={<Highlighter size={16}/>} label="Highlights" active={active === 'Highlights'} onClick={() => setActive('Highlights')} />
        <RailItem icon={<Clock3 size={16}/>} label="Recently added" active={active === 'Recently added'} onClick={() => setActive('Recently added')} />
        <button className="new-collection"><Plus size={15}/> New collection</button>
        <div className="rail-bottom"><RailItem icon={<Settings size={16}/>} label="Settings" active={active === 'Settings'} onClick={() => setActive('Settings')} /><div className="install-card"><Sparkles size={15}/><span><strong>Annotate anywhere</strong><small>Install the browser extension</small></span><ChevronDown size={14}/></div></div>
      </aside>

      <main className="workspace">
        <div className="workspace-heading"><div><div className="breadcrumbs">Library <span>/</span> All clips</div><h1>All clips</h1><p className="subline">Your saved ideas, highlights, and conversations.</p></div><button className="primary" onClick={() => { setClipAdded(false); setShowComposer(true); }}><Plus size={16}/> New clip</button></div>
        <div className="filter-row"><div className="filter-tabs">{['All', 'Videos', 'Articles', 'Podcasts'].map((filter) => <button key={filter} className={activeFilter === filter ? 'tab-active' : ''} aria-pressed={activeFilter === filter} onClick={() => setActiveFilter(filter)}>{filter}</button>)}</div><button className="sort">Recently added <ChevronDown size={14}/></button></div>
        {clipAdded && <div className="success-note" role="status">Clip added to your library.</div>}
        {activeFilter === 'Podcasts' && <div className="empty-state"><strong>No podcast clips yet.</strong><span>Save a podcast episode to see it here.</span></div>}
        {(activeFilter === 'All' || activeFilter === 'Videos') && <section className="clip-card">
          <div className="clip-source"><div className="source-icon">TS</div><div><strong>This Week in Startups</strong><span>youtube.com · added yesterday</span></div><button className="more"><MoreHorizontal size={18}/></button></div>
          <div className="video-preview"><div className="video-gradient"><div className="video-brand">THIS WEEK<br/><b>IN STARTUPS</b></div><div className="video-person"></div><div className="video-play"><Play size={18} fill="currentColor"/></div><span className="duration">04:32</span></div></div>
          <div className="clip-body"><div className="clip-type"><span className="type-dot video-dot"></span> VIDEO CLIP</div><h2>The best ideas are the ones you can finally act on</h2><p>“You can take that idea you’ve been sitting on for years and actually build it in a single weekend.”</p><div className="clip-footer"><div className="clip-tags"><span>#startups</span><span>#building</span></div><div className="clip-actions"><button className={liked ? 'liked' : ''} onClick={() => setLiked(!liked)}><MessageCircle size={16}/> {liked ? 13 : 12}</button><button><Share2 size={16}/> Share</button><button><Bookmark size={16}/> Save</button></div></div></div>
        </section>}
        {(activeFilter === 'All' || activeFilter === 'Articles') && <section className="clip-card text-clip"><div className="clip-source"><div className="source-icon article-icon">NY</div><div><strong>The New York Times</strong><span>nytimes.com · added 3 days ago</span></div><button className="more"><MoreHorizontal size={18}/></button></div><div className="article-quote"><span className="quote-line"></span><div><div className="clip-type"><span className="type-dot article-dot"></span> ARTICLE HIGHLIGHT</div><p>“The future belongs to the people who can make sense of more information, not simply consume more of it.”</p><small>How to think clearly in the age of infinite information</small></div></div><div className="clip-footer"><div className="clip-tags"><span>#reading</span><span>#media</span></div><div className="clip-actions"><button><MessageCircle size={16}/> 8</button><button><Share2 size={16}/> Share</button><button><Bookmark size={16}/> Save</button></div></div></section>}
      </main>

      <aside className="discussion"><div className="discussion-head"><div><p className="eyebrow">ACTIVE DISCUSSION</p><h2>Notes on this clip</h2></div><button aria-label="More discussion options"><MoreHorizontal size={18}/></button></div><div className="highlighted"><div className="highlight-marker"></div><p>“The interface between ideas and action is getting dramatically shorter.”</p><small>Jason Calacanis · 0:48</small></div><div className="note-list">{discussionNotes.map((note, i) => <div className={'note '+(selectedNote === i ? 'selected' : '')} key={`${note.name}-${note.time}-${i}`} onClick={() => setSelectedNote(i)}><div className="note-head"><div className="note-avatar" style={{background: note.color}}>{note.initials}</div><div><strong>{note.name}</strong><span>{note.time}</span></div></div><p>{note.text}</p><div className="note-meta"><button onClick={(e) => e.stopPropagation()}><MessageCircle size={13}/> Reply</button><button>♡ {note.likes}</button></div></div>)}</div><form className="reply-box" onSubmit={submitReply}><input value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Add your annotation…" aria-label="Add your annotation"/><button type="submit" aria-label="Send annotation"><Send size={15}/></button></form></aside>
    </div>}
    {showCommand && <div className="overlay"><div className="command-modal"><button className="close" onClick={() => setShowCommand(false)} aria-label="Close search"><X size={17}/></button><div className="command-input"><Search size={18}/><input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search clips, notes, and people…" aria-label="Search clips, notes, and people"/><kbd>ESC</kbd></div><div className="command-hint">{searchQuery ? `Searching your library for “${searchQuery}”` : 'Try “startup ideas”, “Jason”, or “#reading”'}</div></div></div>}
    {showComposer && <div className="overlay"><form className="composer" onSubmit={submitClip}><button type="button" className="close" onClick={() => setShowComposer(false)} aria-label="Close new clip"><X size={17}/></button><p className="eyebrow">NEW CLIP</p><h2>Save something worth remembering.</h2><div className="url-input"><span>https://</span><input autoFocus value={clipUrl} onChange={(event) => setClipUrl(event.target.value)} placeholder="Paste a link from anywhere" aria-label="Paste a link from anywhere"/></div><div className="composer-actions"><button type="button" onClick={() => setShowComposer(false)}>Cancel</button><button className="primary" type="submit" disabled={!clipUrl.trim()}>Add clip</button></div></form></div>}
    {showAuthModal && <div className="overlay"><div className="auth-modal"><button type="button" className="close" onClick={() => setShowAuthModal(false)} aria-label="Close sign in"><X size={17}/></button><div className="auth-mark">a</div><p className="eyebrow">WELCOME BACK</p><h2>Sign in to Annotated.</h2><p className="auth-subline">Choose an account to continue.</p><div className="oauth-buttons"><button type="button" className="oauth-button" onClick={() => signInWithProvider('google')} disabled={authBusy}><span className="oauth-icon google-icon">G</span> Continue with Google</button><button type="button" className="oauth-button" onClick={() => signInWithProvider('x')} disabled={authBusy}><span className="oauth-icon x-icon">X</span> Continue with X</button></div>{authError && <div className="auth-error" role="alert">{authError}</div>}</div></div>}
  </div>
}

function RailItem({ icon, label, active, onClick, badge }: { icon: ReactNode; label: string; active?: boolean; onClick?: () => void; badge?: string }) { return <button className={'rail-item '+(active ? 'active' : '')} onClick={onClick}>{icon}<span>{label}</span>{badge && <em>{badge}</em>}</button> }

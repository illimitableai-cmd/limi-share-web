// app/s/[token]/page.tsx — v2.1 (Aug 2026)
// Public Living Memory page.
//
// v2.1:
// • Makes photo-heavy memories adaptive: one hero plus a compact secondary gallery.
// • Keeps portrait screenshots fully visible instead of stretching them into long page rows.
// • Opens shared photos at full signed resolution when tapped.
// • Quiets the header CTA while preserving the stronger end-of-memory invitation.
// • Keeps the E026 safe Living Memory composition and legacy payload fallback intact.

import type { Metadata } from 'next';

import { OpenMemoryTempleButton } from './OpenMemoryTempleButton';

type PageProps = {
  params: Promise<{ token: string }>;
};

type SharedAsset = {
  id: string;
  kind: 'photo' | 'video' | 'audio';
  url: string | null;
  thumbUrl: string | null;
  mime: string | null;
  width: number | null;
  height: number | null;
  durationSeconds?: number | null;
};

type NoteModule = {
  id: string;
  type: 'note';
  text: string;
  role?: string;
  style?: string;
  heading?: string;
};

type ChecklistModule = {
  id: string;
  type: 'checklist';
  title?: string;
  items: Array<{ id: string; text: string; done: boolean }>;
};

type ReminderModule = {
  id: string;
  type: 'reminder';
  title?: string;
  datetime: string;
  completed: boolean;
  repeat?: string;
  priority?: string;
  notes?: string;
  assignee?: string;
};

type EventModule = {
  id: string;
  type: 'event';
  title: string;
  startsAt?: string;
  endsAt?: string;
  allDay?: boolean;
  location?: string;
  repeat?: string;
  people?: string[];
  notes?: string;
  cancelled?: boolean;
};

type LinkModule = {
  id: string;
  type: 'link';
  url: string;
  title?: string;
  description?: string;
  category?: string;
  savedReason?: string;
  favourite?: boolean;
};

type PublicModule =
  | NoteModule
  | ChecklistModule
  | ReminderModule
  | EventModule
  | LinkModule;

type SharedMemoryResponse = {
  ok?: boolean;
  schemaVersion?: number;
  share?: {
    title?: string | null;
    description?: string | null;
  };
  memory?: {
    id?: string | null;
    title?: string | null;
    body?: string | null;
    createdAt?: string | null;
  };
  composition?: {
    modules?: PublicModule[];
    assets?: SharedAsset[];
  };
  assets?: SharedAsset[];
};

async function getSharedMemory(token: string): Promise<SharedMemoryResponse | null> {
  const res = await fetch(
    `https://wuiqgeqxgsalnuzfaekz.supabase.co/functions/v1/public-memory-share?token=${encodeURIComponent(token)}`,
    { cache: 'no-store' },
  );

  if (!res.ok) return null;
  return res.json() as Promise<SharedMemoryResponse>;
}

function formatDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatDateTime(value?: string | null, allDay = false) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(allDay ? {} : { hour: '2-digit', minute: '2-digit' }),
  }).format(date);
}

function cleanText(value: unknown, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function isPortrait(asset: SharedAsset) {
  return !!asset.width && !!asset.height && asset.height > asset.width * 1.08;
}

function VisualAsset({
  asset,
  title,
  hero = false,
}: {
  asset: SharedAsset;
  title: string;
  hero?: boolean;
}) {
  const src = asset.url || asset.thumbUrl || '';
  const portrait = isPortrait(asset);
  const frameStyle = hero
    ? { ...styles.heroFrame, ...(portrait ? styles.heroFramePortrait : {}) }
    : { ...styles.galleryFrame, ...(portrait ? styles.galleryFramePortrait : {}) };
  const mediaStyle = portrait
    ? { ...styles.visualMedia, objectFit: 'contain' as const }
    : styles.visualMedia;

  if (asset.kind === 'video' && asset.url) {
    return (
      <figure style={frameStyle}>
        <video
          controls
          playsInline
          preload="metadata"
          poster={asset.thumbUrl || undefined}
          style={mediaStyle}
        >
          <source src={asset.url} type={asset.mime || undefined} />
        </video>
      </figure>
    );
  }

  return (
    <a
      href={asset.url || src}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open ${title} image full size`}
      style={styles.mediaLink}
    >
      <figure style={frameStyle}>
        <img src={src} alt={`${title} — memory`} style={mediaStyle} />
        <span style={styles.expandHint}>View full size ↗</span>
      </figure>
    </a>
  );
}

function ModuleCard({ module }: { module: PublicModule }) {
  if (module.type === 'note') {
    const isQuote = module.style === 'quote';
    return (
      <section style={{ ...styles.moduleCard, ...(isQuote ? styles.quoteCard : {}) }}>
        {module.heading ? <p style={styles.moduleEyebrow}>{module.heading}</p> : null}
        <p style={isQuote ? styles.quoteText : styles.moduleBody}>{module.text}</p>
      </section>
    );
  }

  if (module.type === 'checklist') {
    const completeCount = module.items.filter((item) => item.done).length;
    return (
      <section style={styles.moduleCard}>
        <div style={styles.moduleHeadingRow}>
          <div>
            <p style={styles.moduleEyebrow}>Checklist</p>
            <h2 style={styles.moduleTitle}>{module.title || 'Things to remember'}</h2>
          </div>
          <span style={styles.countPill}>{completeCount}/{module.items.length}</span>
        </div>
        <div style={styles.checklist}>
          {module.items.map((item) => (
            <div key={item.id} style={styles.checklistRow}>
              <span style={{ ...styles.checkbox, ...(item.done ? styles.checkboxDone : {}) }}>
                {item.done ? '✓' : ''}
              </span>
              <span style={{ ...styles.checkText, ...(item.done ? styles.checkTextDone : {}) }}>
                {item.text}
              </span>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (module.type === 'event') {
    return (
      <section style={styles.moduleCard}>
        <p style={styles.moduleEyebrow}>Event</p>
        <h2 style={styles.moduleTitle}>{module.title}</h2>
        <div style={styles.detailStack}>
          {module.startsAt ? <p style={styles.detailLine}>◷ {formatDateTime(module.startsAt, module.allDay)}</p> : null}
          {module.location ? <p style={styles.detailLine}>⌖ {module.location}</p> : null}
          {module.people?.length ? <p style={styles.detailLine}>◎ {module.people.join(', ')}</p> : null}
          {module.notes ? <p style={styles.moduleBody}>{module.notes}</p> : null}
          {module.cancelled ? <p style={styles.cancelled}>Cancelled</p> : null}
        </div>
      </section>
    );
  }

  if (module.type === 'reminder') {
    return (
      <section style={styles.moduleCard}>
        <p style={styles.moduleEyebrow}>Reminder</p>
        <h2 style={styles.moduleTitle}>{module.title || 'Remember this'}</h2>
        <p style={styles.detailLine}>◷ {formatDateTime(module.datetime)}</p>
        {module.notes ? <p style={styles.moduleBody}>{module.notes}</p> : null}
        {module.completed ? <span style={styles.completePill}>Completed</span> : null}
      </section>
    );
  }

  return (
    <a href={module.url} target="_blank" rel="noreferrer" style={styles.linkCard}>
      <div>
        <p style={styles.moduleEyebrow}>{module.category || 'Saved link'}</p>
        <h2 style={styles.moduleTitle}>{module.title || module.url}</h2>
        {module.description ? <p style={styles.moduleBody}>{module.description}</p> : null}
      </div>
      <span style={styles.linkArrow}>↗</span>
    </a>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const data = await getSharedMemory(token);

  if (!data?.ok) {
    return {
      title: 'Memory unavailable | Memory Temple',
      description: 'This shared memory may have expired or been disabled.',
      robots: { index: false, follow: false },
    };
  }

  const title = cleanText(data.share?.title || data.memory?.title, 'Shared memory');
  const description = cleanText(
    data.share?.description || data.memory?.body,
    'A private memory shared from Memory Temple.',
  );
  const url = `https://share.illimitableai.com/s/${encodeURIComponent(token)}`;
  const imageUrl = `${url}/opengraph-image`;

  return {
    title: `${title} | Memory Temple`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Memory Temple',
      type: 'article',
      images: [{ url: imageUrl, width: 800, height: 420, alt: title, type: 'image/png' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [imageUrl] },
    robots: { index: false, follow: false },
  };
}

export default async function SharedMemoryPage({ params }: PageProps) {
  const { token } = await params;
  const data = await getSharedMemory(token);

  if (!data?.ok) {
    return (
      <main style={styles.page}>
        <section style={styles.emptyCard}>
          <p style={styles.brandEyebrow}>Limi</p>
          <h1 style={styles.emptyTitle}>Memory unavailable</h1>
          <p style={styles.emptyText}>This share link may have expired or been disabled.</p>
        </section>
      </main>
    );
  }

  const rawAssets = data.composition?.assets ?? data.assets ?? [];
  const assets = rawAssets.filter((asset) => asset.url || asset.thumbUrl);
  const visualAssets = assets.filter((asset) => asset.kind === 'photo' || asset.kind === 'video');
  const audioAssets = assets.filter((asset) => asset.kind === 'audio' && asset.url);
  const modules = data.composition?.modules ?? [];
  const heroAsset = visualAssets[0] ?? null;
  const secondaryAssets = visualAssets.slice(1);

  const title = cleanText(data.share?.title || data.memory?.title, 'Shared memory');
  const story = cleanText(data.share?.description || data.memory?.body);
  const date = formatDate(data.memory?.createdAt);

  return (
    <main style={styles.page}>
      <section style={styles.shell}>
        <header style={styles.header}>
          <div style={styles.brandBlock}>
            <p style={styles.brand}>✦ Limi</p>
            <p style={styles.byline}>Shared from Memory Temple</p>
          </div>
          <OpenMemoryTempleButton memoryId={data.memory?.id} compact />
        </header>

        <article style={styles.card}>
          <div style={styles.storyBlock}>
            {date ? <p style={styles.date}>{date}</p> : null}
            <h1 style={styles.title}>{title}</h1>
            {story ? <p style={styles.story}>{story}</p> : null}
          </div>

          {heroAsset ? (
            <section style={styles.mediaSection}>
              <VisualAsset asset={heroAsset} title={title} hero />
              {secondaryAssets.length ? (
                <div style={styles.secondaryGallery}>
                  {secondaryAssets.map((asset) => (
                    <VisualAsset key={asset.id} asset={asset} title={title} />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {audioAssets.length ? (
            <section style={styles.contentSection}>
              <p style={styles.sectionEyebrow}>Listen</p>
              <div style={styles.audioStack}>
                {audioAssets.map((asset, index) => (
                  <div key={asset.id} style={styles.audioCard}>
                    <div>
                      <p style={styles.audioTitle}>Audio memory{audioAssets.length > 1 ? ` ${index + 1}` : ''}</p>
                      <p style={styles.audioMeta}>A moment saved with this memory</p>
                    </div>
                    <audio controls preload="metadata" src={asset.url || undefined} style={styles.audioPlayer} />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {modules.length ? (
            <section style={styles.contentSection}>
              <p style={styles.sectionEyebrow}>Inside this memory</p>
              <div style={styles.moduleGrid}>
                {modules.map((module) => <ModuleCard key={module.id} module={module} />)}
              </div>
            </section>
          ) : null}

          <footer style={styles.footer}>
            <div style={styles.footerGlow} />
            <p style={styles.footerKicker}>Memory Temple</p>
            <h2 style={styles.footerTitle}>Keep moments like this together.</h2>
            <p style={styles.footerText}>
              Memory Temple turns photos, thoughts and everyday details into memories that stay meaningful.
            </p>
            <div style={styles.footerAction}>
              <OpenMemoryTempleButton memoryId={data.memory?.id} />
            </div>
          </footer>
        </article>

        <p style={styles.privacyNote}>Shared privately by link · No account required to view</p>
      </section>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: 'radial-gradient(circle at 8% 0%, rgba(124,92,232,0.18), transparent 30%), radial-gradient(circle at 92% 22%, rgba(208,151,255,0.16), transparent 26%), linear-gradient(180deg, #FBFAFF 0%, #F3EFF9 100%)',
    color: '#151827',
    fontFamily: 'var(--font-geist-sans), Inter, ui-sans-serif, system-ui, sans-serif',
    padding: 'clamp(14px, 4vw, 32px)',
  },
  shell: { width: '100%', maxWidth: 820, margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 },
  brandBlock: { minWidth: 0 },
  brand: { margin: 0, fontSize: 'clamp(21px, 5vw, 24px)', fontWeight: 900, letterSpacing: -0.8 },
  byline: { margin: '2px 0 0', fontSize: 'clamp(11px, 2.8vw, 13px)', color: '#6B7280', fontWeight: 700 },
  card: { background: 'rgba(255,255,255,0.9)', border: '1px solid rgba(17,24,39,0.07)', borderRadius: 34, overflow: 'hidden', boxShadow: '0 26px 80px rgba(51,35,102,0.14)', backdropFilter: 'blur(18px)' },
  storyBlock: { padding: 'clamp(28px, 6vw, 50px) clamp(22px, 6vw, 48px) 28px' },
  date: { margin: '0 0 14px', color: '#7C5CE8', fontSize: 13, fontWeight: 900, letterSpacing: 0.5, textTransform: 'uppercase' },
  title: { margin: 0, maxWidth: 680, fontSize: 'clamp(38px, 8vw, 68px)', lineHeight: 0.95, letterSpacing: 'clamp(-2.6px, -0.05em, -1.6px)', fontWeight: 950 },
  story: { margin: '22px 0 0', maxWidth: 680, color: '#3F4658', fontSize: 'clamp(18px, 3.5vw, 23px)', lineHeight: 1.52, fontWeight: 580 },
  mediaSection: { padding: '0 18px 18px' },
  mediaLink: { display: 'block', color: 'inherit', textDecoration: 'none' },
  heroFrame: { position: 'relative', margin: 0, height: 'clamp(300px, 62vw, 510px)', borderRadius: 26, overflow: 'hidden', background: '#ECE8F5' },
  heroFramePortrait: { height: 'clamp(320px, 88vw, 540px)', background: 'linear-gradient(145deg, #EDE8F7, #E4DFF0)' },
  secondaryGallery: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 10 },
  galleryFrame: { position: 'relative', margin: 0, height: 'clamp(170px, 38vw, 300px)', borderRadius: 20, overflow: 'hidden', background: '#ECE8F5' },
  galleryFramePortrait: { background: 'linear-gradient(145deg, #EEE9F7, #E5E0EF)' },
  visualMedia: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  expandHint: { position: 'absolute', right: 10, bottom: 10, padding: '6px 9px', borderRadius: 999, background: 'rgba(11,16,32,0.72)', color: '#FFFFFF', fontSize: 10, lineHeight: 1, fontWeight: 800, backdropFilter: 'blur(8px)' },
  contentSection: { padding: '16px 18px 2px' },
  sectionEyebrow: { margin: '0 8px 12px', color: '#7C5CE8', fontSize: 12, fontWeight: 900, letterSpacing: 0.7, textTransform: 'uppercase' },
  moduleGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 12 },
  moduleCard: { borderRadius: 24, padding: 22, background: '#F8F6FC', border: '1px solid rgba(64,43,115,0.07)' },
  quoteCard: { background: 'linear-gradient(135deg, #F3EEFF, #FAF8FF)', borderLeft: '4px solid #7C5CE8' },
  moduleHeadingRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 },
  moduleEyebrow: { margin: '0 0 7px', color: '#8065D6', fontSize: 11, fontWeight: 900, letterSpacing: 0.6, textTransform: 'uppercase' },
  moduleTitle: { margin: 0, color: '#1B1F31', fontSize: 21, lineHeight: 1.2, letterSpacing: -0.5, fontWeight: 850 },
  moduleBody: { margin: '10px 0 0', color: '#555D70', fontSize: 15, lineHeight: 1.55, fontWeight: 560 },
  quoteText: { margin: 0, color: '#30294A', fontSize: 20, lineHeight: 1.5, fontWeight: 650, fontStyle: 'italic' },
  countPill: { flexShrink: 0, borderRadius: 999, padding: '6px 9px', background: '#ECE7FA', color: '#684FC5', fontSize: 11, fontWeight: 900 },
  checklist: { display: 'grid', gap: 10, marginTop: 16 },
  checklistRow: { display: 'flex', alignItems: 'flex-start', gap: 10 },
  checkbox: { width: 21, height: 21, flex: '0 0 21px', display: 'grid', placeItems: 'center', borderRadius: 7, border: '1.5px solid #B5ACC9', color: '#FFFFFF', fontSize: 12, fontWeight: 900 },
  checkboxDone: { background: '#7C5CE8', borderColor: '#7C5CE8' },
  checkText: { color: '#333A4E', fontSize: 15, lineHeight: 1.45, fontWeight: 600 },
  checkTextDone: { color: '#8A90A0', textDecoration: 'line-through' },
  detailStack: { marginTop: 13 },
  detailLine: { margin: '8px 0 0', color: '#555D70', fontSize: 14, lineHeight: 1.45, fontWeight: 650 },
  cancelled: { display: 'inline-block', margin: '12px 0 0', padding: '6px 9px', borderRadius: 999, background: '#FDECEC', color: '#A73B3B', fontSize: 11, fontWeight: 900 },
  completePill: { display: 'inline-block', marginTop: 12, padding: '6px 9px', borderRadius: 999, background: '#E9F7EF', color: '#287A4D', fontSize: 11, fontWeight: 900 },
  linkCard: { display: 'flex', justifyContent: 'space-between', gap: 18, borderRadius: 24, padding: 22, background: '#F8F6FC', border: '1px solid rgba(64,43,115,0.07)', color: 'inherit', textDecoration: 'none' },
  linkArrow: { color: '#7C5CE8', fontSize: 24, lineHeight: 1, fontWeight: 800 },
  audioStack: { display: 'grid', gap: 12 },
  audioCard: { display: 'grid', gap: 14, padding: 20, borderRadius: 24, background: '#F8F6FC', border: '1px solid rgba(64,43,115,0.07)' },
  audioTitle: { margin: 0, fontSize: 17, fontWeight: 850, letterSpacing: -0.3 },
  audioMeta: { margin: '4px 0 0', color: '#777E8E', fontSize: 12, fontWeight: 650 },
  audioPlayer: { width: '100%' },
  footer: { position: 'relative', overflow: 'hidden', margin: '18px', padding: 'clamp(24px, 6vw, 38px)', borderRadius: 28, background: '#0B1020', color: '#FFFFFF' },
  footerGlow: { position: 'absolute', width: 240, height: 240, borderRadius: 999, right: -70, top: -110, background: 'radial-gradient(circle, rgba(124,92,232,0.48), transparent 68%)', pointerEvents: 'none' },
  footerKicker: { position: 'relative', margin: '0 0 10px', color: '#BFB0FF', fontSize: 12, fontWeight: 900, letterSpacing: 0.8, textTransform: 'uppercase' },
  footerTitle: { position: 'relative', margin: 0, maxWidth: 520, fontSize: 'clamp(28px, 6vw, 42px)', lineHeight: 1.04, letterSpacing: -1.3, fontWeight: 900 },
  footerText: { position: 'relative', margin: '14px 0 0', maxWidth: 560, color: 'rgba(255,255,255,0.74)', fontSize: 15, lineHeight: 1.55, fontWeight: 560 },
  footerAction: { position: 'relative', marginTop: 20 },
  privacyNote: { margin: '14px 0 6px', textAlign: 'center', color: '#7B8190', fontSize: 12, fontWeight: 650 },
  emptyCard: { maxWidth: 440, margin: '18vh auto 0', background: '#FFFFFF', borderRadius: 28, padding: 28, textAlign: 'center', boxShadow: '0 24px 70px rgba(51,35,102,0.14)' },
  brandEyebrow: { margin: '0 0 8px', color: '#7C5CE8', fontSize: 13, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 0.5 },
  emptyTitle: { margin: 0, fontSize: 30, fontWeight: 950, letterSpacing: -1 },
  emptyText: { margin: '12px 0 0', color: '#6B7280', fontSize: 15, lineHeight: 1.5, fontWeight: 650 },
};
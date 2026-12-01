import type { Metadata } from 'next';
import { reiyaBody, reiyaHeading } from '@/app/reiya/_components/fonts';

export const metadata: Metadata = { title: 'Color system', robots: { index: false } };

// Keep these in sync with the tokens in app/globals.css
const PRIMARY = [
  ['50', '#f0fdfa'], ['100', '#ccfbf1'], ['200', '#99f6e4'], ['300', '#5eead4'], ['400', '#2dd4bf'],
  ['500', '#14b8a6'], ['600', '#0d9488'], ['700', '#0f766e'], ['800', '#115e59'], ['900', '#134e4a'],
] as const;
const SECONDARY = [
  ['50', '#ecfeff'], ['100', '#cffafe'], ['200', '#a5f3fc'], ['300', '#67e8f9'], ['400', '#22d3ee'],
  ['500', '#06b6d4'], ['600', '#0891b2'], ['700', '#0e7490'], ['800', '#155e75'], ['900', '#164e63'], ['950', '#083344'],
] as const;
const ACCENT = [
  ['300', '#a9b0f2'], ['400', '#6471e0'], ['500', '#2f39a9'], ['Rose', '#fb7185'], ['Orange', '#fb923c'],
] as const;
const NEUTRAL = [
  ['50', '#f6f7f7'], ['100', '#eceeef'], ['200', '#d9dcde'], ['300', '#b5babd'], ['400', '#8a9094'], ['500', '#62686c'],
  ['600', '#43484b'], ['700', '#2c2f31'], ['800', '#1b1c1e'], ['850', '#141516'], ['900', '#0e0f10'], ['950', '#0a0b0c'],
] as const;
const SEMANTIC = [
  ['Success', 'success', '#34d399', '#16a34a', 'Working, paid, completed, online'],
  ['Warning', 'warning', '#fbbf24', '#b45309', 'Patches, low stock, needs attention'],
  ['Danger', 'danger', '#f87171', '#dc2626', 'Errors, discontinued, failed, destructive'],
  ['Info', 'info', '#60a5fa', '#2563eb', 'Announcements, neutral notices'],
] as const;
const ROLES = [
  ['page', 'The page background (neutral, 60%)'], ['surface', 'Cards, panels, sections (secondary, 30%)'], ['raised', 'Hover, inputs, skeletons'], ['line', 'Borders and dividers'],
  ['ink', 'Main text'], ['ink-muted', 'Secondary text'], ['ink-subtle', 'Hints and captions'],
] as const;

function Section({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mt-16">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm text-ink-muted">{text}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Swatch({ name, hex, dark = false }: { name: string; hex: string; dark?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="h-16" style={{ background: hex }} />
      <div className="p-2.5 text-xs"><p className={'font-semibold ' + (dark ? 'text-ink' : '')}>{name}</p><p className="font-mono text-ink-subtle">{hex}</p></div>
    </div>
  );
}

function RoleCard({ light }: { light?: boolean }) {
  return (
    <div className={(light ? 'theme-light ' : '') + 'rounded-2xl border border-line bg-page p-4 text-ink'}>
      <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink-subtle">{light ? 'Light mode' : 'Dark mode'}</p>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-6 place-items-center rounded-full bg-primary-500 text-[11px] text-white">S</span> Card title</p>
        <p className="mt-2 text-sm text-ink-muted">Secondary text sits on a surface. <a className="font-medium text-primary-500 underline underline-offset-4">A primary link</a></p>
        <p className="mt-1 text-xs text-ink-subtle">Caption text</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black">Accent button</span>
          <span className="rounded-full border border-line-strong bg-raised px-4 py-1.5 text-xs font-semibold text-ink">Secondary</span>
          <span className="status status-success">Working</span>
          <span className="status status-warning">Patch</span>
          <span className="status status-danger">Dead</span>
          <span className="status status-info">News</span>
        </div>
      </div>
    </div>
  );
}

export default function StyleGuide() {
  return (
    <div className={reiyaBody.variable + ' ' + reiyaHeading.variable + ' min-h-screen bg-page font-[family-name:var(--font-reiya-body)] text-[15px] text-ink [&_h1]:font-[family-name:var(--font-reiya-heading)] [&_h2]:font-[family-name:var(--font-reiya-heading)]'}>
      <div className="px-4 pb-28 pt-14 md:pl-24 md:pr-10">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-300">Design system</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Color system</h1>
          <p className="mt-3 max-w-2xl text-ink-muted">Five families, each with one job, balanced by the 60-30-10 rule. Built on the palette #6471e0, #F4F0E2, #A6C8E2 and #2dd4bf.</p>

          <div className="mt-8 overflow-hidden rounded-2xl border border-line">
            <div className="flex h-14 text-xs font-semibold">
              <div className="flex w-[60%] items-center justify-center bg-neutral-900 text-white ring-1 ring-inset ring-line">60% Neutral</div>
              <div className="flex w-[30%] items-center justify-center bg-secondary-600 text-white">30% Secondary</div>
              <div className="flex w-[10%] items-center justify-center bg-white text-black">10% Accent</div>
            </div>
            <div className="grid gap-px bg-line text-sm md:grid-cols-3">
              <p className="bg-surface p-4 text-ink-muted"><strong className="text-ink">60% Neutral.</strong> Near-black page backgrounds, white text and lines. The calm base you see most.</p>
              <p className="bg-surface p-4 text-ink-muted"><strong className="text-ink">30% Secondary.</strong> Panels, cards, sections and navigation. Gives structure.</p>
              <p className="bg-surface p-4 text-ink-muted"><strong className="text-ink">10% Accent.</strong> Only the one thing you want clicked or noticed: the main button, a badge.</p>
            </div>
          </div>

          <Section title="Primary" text="The brand voice: #2dd4bf. Links, headings, icons, focus rings, selected states and the first series in charts. Not the page background, not every button.">
            <div className="grid grid-cols-5 gap-3 md:grid-cols-10">{PRIMARY.map(([n, hex]) => <Swatch key={n} name={'primary-' + n} hex={hex} />)}</div>
          </Section>

          <Section title="Secondary" text="Cyan, the second glow in Reiya's gradients. Cards with a tint, sections, tags, secondary chart series.">
            <div className="grid grid-cols-4 gap-3 md:grid-cols-6">{SECONDARY.map(([n, hex]) => <Swatch key={n} name={'secondary-' + n} hex={hex} />)}</div>
          </Section>

          <Section title="Accent" text="Violet, rose and orange. The 10%: a badge, one highlight per screen. If everything is highlighted, nothing is.">
            <div className="grid grid-cols-5 gap-3">{ACCENT.map(([n, hex]) => <Swatch key={n} name={'accent-' + String(n).toLowerCase()} hex={hex} />)}</div>
          </Section>

          <Section title="Neutral" text="900 is the page, 850 a card, 800 raised, 700 a line. Text is white.">
            <div className="grid grid-cols-4 gap-3 md:grid-cols-6">{NEUTRAL.map(([n, hex]) => <Swatch key={n} name={'neutral-' + n} hex={hex} />)}</div>
          </Section>

          <Section title="Semantic (status)" text="Only for state. Dark mode uses the bright step, light mode the darker step so the text stays readable.">
            <div className="grid gap-3 md:grid-cols-2">
              {SEMANTIC.map(([label, token, darkHex, lightHex, use]) => (
                <div key={token} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className={'status status-' + token}>{label}</span>
                    <span className="font-mono text-xs text-ink-subtle">{token}</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <div className="h-10 flex-1 rounded-lg" style={{ background: darkHex }} />
                    <div className="h-10 flex-1 rounded-lg" style={{ background: lightHex }} />
                  </div>
                  <p className="mt-2 font-mono text-xs text-ink-subtle">dark {darkHex} · light {lightHex}</p>
                  <p className="mt-1 text-sm text-ink-muted">{use}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section title="All five together" text="The same card in dark and light mode: neutral page, secondary panel, primary link and icon, one accent button, and status badges.">
            <div className="grid gap-4 md:grid-cols-2"><RoleCard /><RoleCard light /></div>
            <ul className="mt-5 grid gap-2 text-sm text-ink-muted sm:grid-cols-2">
              {ROLES.map(([name, use]) => <li key={name}><code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink">{name}</code> {use}</li>)}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

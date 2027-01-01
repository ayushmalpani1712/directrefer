import type { ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro } from '@/components/public/parts'
import { GUIDES, GUIDE_AUTHOR, readMinutes, type GuideBlock } from '@/data/guides'
import { longDate } from '@/config/legal'

const CATEGORIES = [...new Set(GUIDES.map(g => g.category))]

function withLinks(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\(\/[^)]*\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/)
    return link ? <Link key={i} to={link[2]} className="tap-target text-primary underline underline-offset-4">{link[1]}</Link> : part
  })
}

function Block({ block }: { block: GuideBlock }) {
  if (typeof block === 'string') return <p>{withLinks(block)}</p>
  if ('template' in block) {
    return (
      <figure className="rounded-xl border border-v3-line bg-v3-grey p-5 sm:p-6">
        <figcaption className="text-sm font-semibold">{block.label}</figcaption>
        <blockquote className="mt-2 whitespace-pre-line text-base leading-relaxed text-v3-ink-2">{block.template}</blockquote>
      </figure>
    )
  }
  const List = 'steps' in block ? 'ol' : 'ul'
  const items = 'steps' in block ? block.steps : block.list
  return (
    <List className={`${'steps' in block ? 'list-decimal' : 'list-disc'} space-y-2 pl-5`}>
      {items.map((item) => <li key={item}>{withLinks(item)}</li>)}
    </List>
  )
}

export default function GuidesPage() {
  const { topic } = useParams<{ topic: string }>()

  if (topic === 'tech-job-referral-guide-2024') return <Navigate to="/guides/tech-job-referral-guide" replace />

  if (topic) {
    const guide = GUIDES.find(g => g.slug === topic)
    if (!guide) {
      return (
        <PublicFrame>
          <PageIntro title="Guide not found"><Link to="/guides" className="font-medium text-v3-ink underline underline-offset-[3px]">Browse all guides</Link></PageIntro>
        </PublicFrame>
      )
    }
    const anchors = guide.sections.map((section, i) => ({ id: `part-${i + 1}`, section }))
    return (
      <PublicFrame>
        <article>
          <header className="in pb-12 pt-12 sm:pt-16">
            <Link to="/guides" viewTransition className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-v3-ink-2 hover:text-v3-accent"><ArrowLeft className="size-[18px]" strokeWidth={1.75} aria-hidden /> All guides</Link>
            <h1 className="mt-4 max-w-[22ch] text-[clamp(2.125rem,1.5rem+2.4vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.036em]">{guide.title}</h1>
            <p className="mt-5 max-w-[60ch] text-[1.1875rem] leading-[1.55] text-v3-mute">{guide.description}</p>
            <p className="mt-6 text-[15px] text-v3-mute">
              By <a href={GUIDE_AUTHOR.url} target="_blank" rel="noopener noreferrer author" className="tap-target font-medium text-v3-ink underline underline-offset-[3px]">{GUIDE_AUTHOR.name}</a>, {GUIDE_AUTHOR.role}. {readMinutes(guide)} min read.
              <br />
              Published <time dateTime={guide.published}>{longDate(guide.published)}</time>. Updated <time dateTime={guide.updated}>{longDate(guide.updated)}</time>.
            </p>
          </header>
          <div className="in grid gap-x-16 gap-y-8 border-t border-v3-line pb-24 pt-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <nav aria-label="In this guide" className="hidden lg:block">
              <div className="sticky top-24">
                <p className="font-semibold">In this guide</p>
                <ol className="mt-2">{anchors.map((x) => <li key={x.id}><a href={`#${x.id}`} className="block py-1.5 text-[15px] leading-snug text-v3-mute hover:text-v3-ink">{x.section.heading}</a></li>)}</ol>
              </div>
            </nav>
            <div className="max-w-[68ch] text-[1.0625rem] leading-[1.65] text-v3-ink-2">
              <div className="space-y-4">{guide.intro.map((para) => <Block key={para} block={para} />)}</div>
              {anchors.map(({ id, section }) => (
                <section key={id} id={id} className="mt-12 space-y-4">
                  <h2 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.026em] text-v3-ink">{section.heading}</h2>
                  {section.blocks.map((block, i) => <Block key={i} block={block} />)}
                </section>
              ))}
            </div>
          </div>
        </article>
        <section className="end !mt-0">
          <div className="in">
            <div><h2>Ready to put this into practice?</h2><p>Choose a company and ask someone who works there.</p></div>
            <div className="acts"><Link className="btn" to="/referral">Browse companies</Link></div>
          </div>
        </section>
      </PublicFrame>
    )
  }

  const [lead, ...rest] = GUIDES
  return (
    <PublicFrame>
      <PageIntro title="Career and referral guides" className="!pb-12">Practical advice on employee referrals, job hunting, and career growth.</PageIntro>
      <div className="in pb-28">
        <Link to={`/guides/${lead.slug}`} viewTransition className="group block rounded-2xl border border-v3-line bg-v3-grey p-6 transition-colors duration-fast hover:border-v3-edge sm:p-12">
          <h2 className="max-w-[24ch] text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.032em] group-hover:text-v3-accent">{lead.title}</h2>
          <p className="mt-4 max-w-[60ch] text-lg text-v3-mute">{lead.description}</p>
          <p className="mt-6 text-[15px] text-v3-ink-2">{readMinutes(lead)} min read, {lead.category}</p>
        </Link>
        {CATEGORIES.map((cat) => {
          const guides = rest.filter((g) => g.category === cat)
          if (guides.length === 0) return null
          return (
            <section key={cat} className="mt-16">
              <h2 className="text-2xl font-semibold tracking-[-0.024em]">{cat}</h2>
              <ul className="mt-5 grid gap-x-16 md:grid-cols-2">
                {guides.map((guide) => (
                  <li key={guide.slug} className="border-t border-v3-line">
                    <Link to={`/guides/${guide.slug}`} viewTransition className="group block py-6">
                      <h3 className="text-[1.1875rem] font-semibold leading-snug tracking-[-0.015em] group-hover:text-v3-accent">{guide.title}</h3>
                      <p className="mt-1.5 text-v3-mute">{guide.description}</p>
                      <p className="mt-2.5 text-sm text-v3-ink-2">{readMinutes(guide)} min read</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </PublicFrame>
  )
}

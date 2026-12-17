import type { ReactNode } from 'react'
import { Link, Navigate, useParams, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, BookOpen, Clock, Users } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { GUIDES, GUIDE_AUTHOR, readMinutes, type GuideBlock } from '@/data/guides'
import { longDate } from '@/config/legal'

const CATEGORIES = [...new Set(GUIDES.map(g => g.category))]

function withLinks(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\(\/[^)]*\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/)
    return link ? <Link key={i} to={link[2]} className="text-primary underline underline-offset-4">{link[1]}</Link> : part
  })
}

function Block({ block }: { block: GuideBlock }) {
  if (typeof block === 'string') return <p className="text-foreground leading-relaxed">{withLinks(block)}</p>
  if ('template' in block) {
    return (
      <figure className="rounded-xl border border-border/50 bg-muted/30 p-5">
        <figcaption className="text-sm font-semibold">{block.label}</figcaption>
        <blockquote className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{block.template}</blockquote>
      </figure>
    )
  }
  const List = 'steps' in block ? 'ol' : 'ul'
  const items = 'steps' in block ? block.steps : block.list
  return (
    <List className={`${'steps' in block ? 'list-decimal' : 'list-disc'} space-y-2 pl-5 text-foreground leading-relaxed`}>
      {items.map((item) => <li key={item}>{withLinks(item)}</li>)}
    </List>
  )
}

export default function GuidesPage() {
  const { topic } = useParams<{ topic: string }>()
  const navigate = useNavigate()

  if (topic === 'tech-job-referral-guide-2024') return <Navigate to="/guides/tech-job-referral-guide" replace />

  if (topic) {
    const guide = GUIDES.find(g => g.slug === topic)
    if (!guide) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight">Guide not found</h1>
            <Link to="/guides" className="mt-4 inline-block text-primary hover:underline">Browse all guides</Link>
          </div>
        </div>
      )
    }
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
            <Logo />
            <Link to="/guides" className="text-sm text-muted-foreground hover:text-foreground">All guides</Link>
          </div>
        </header>
        <main>
        <article className="mx-auto max-w-3xl px-4 py-12">
          <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/guides')} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to guides
          </button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" /> {guide.category} &middot; {readMinutes(guide)} min read
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{guide.title}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{guide.description}</p>
          <p className="mt-4 text-sm text-muted-foreground">
            By <a href={GUIDE_AUTHOR.url} target="_blank" rel="noopener noreferrer author" className="font-medium text-foreground underline underline-offset-4">{GUIDE_AUTHOR.name}</a>, {GUIDE_AUTHOR.role}
            <br />
            Published <time dateTime={guide.published}>{longDate(guide.published)}</time>. Updated <time dateTime={guide.updated}>{longDate(guide.updated)}</time>.
          </p>
          <div className="mt-8 space-y-4">
            {guide.intro.map((para) => <Block key={para} block={para} />)}
          </div>
          {guide.sections.map((section) => (
            <section key={section.heading} className="mt-10 space-y-4">
              <h2 className="font-display text-2xl font-bold tracking-tight">{section.heading}</h2>
              {section.blocks.map((block, i) => <Block key={i} block={block} />)}
            </section>
          ))}
          <div className="mt-12 rounded-xl border border-border/50 bg-muted/30 p-6 text-center">
            <h2 className="font-semibold">Ready to put this into practice?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose a company and ask someone who works there.</p>
            <Link to="/referral" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Browse companies <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </article>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo />
          <Link to="/login" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">Sign up</Link>
        </div>
      </header>
      <main>
      <section className="px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Career & Referral Guides</h1>
        <p className="mt-4 text-lg text-muted-foreground">Practical advice on employee referrals, job hunting, and career growth.</p>
      </section>
      <section className="mx-auto max-w-5xl px-4 pb-16">
        {CATEGORIES.map(cat => (
          <div key={cat} className="mb-10">
            <h2 className="mb-4 font-display text-2xl font-bold tracking-tight">{cat}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
              {GUIDES.filter(g => g.category === cat).map(guide => (
                <Link key={guide.slug} to={`/guides/${guide.slug}`} className="group flex flex-col rounded-xl border border-border/50 bg-card p-5 hover:shadow-md transition-shadow h-full">
                  <h3 className="font-semibold group-hover:text-primary transition-colors">{guide.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{guide.description}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {readMinutes(guide)} min read</span>
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {guide.category}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
      </main>
    </div>
  )
}

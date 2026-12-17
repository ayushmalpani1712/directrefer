import { useEffect } from 'react'
import { Link, Navigate, useParams, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, BookOpen, Clock, Users } from 'lucide-react'
import { Logo } from '@/components/Logo'

interface Guide {
  slug: string
  title: string
  description: string
  readTime: string
  category: string
  content: string[]
}

const GUIDES: Guide[] = [
  {
    slug: 'how-to-get-a-referral',
    title: 'How to Get an Employee Referral at Top Tech Companies',
    description: 'A step-by-step guide to requesting and receiving employee referrals that actually lead to interviews.',
    readTime: '5 min read',
    category: 'Getting Started',
    content: [
      'A referral puts your application in front of a person who can speak for you, instead of a queue. Here is how to ask for one well.',
      'Step 1: Complete your profile. Make sure your skills, experience, and target roles are up to date. Professionals want to see a complete profile before deciding to refer you.',
      'Step 2: Find the right professional. Look for someone who works at your target company and role. The more relevant their position, the stronger the referral.',
      'Step 3: Personalize your request. Mention why you want to work at that company, what skills you bring, and how you found them. Generic requests get ignored.',
      'Step 4: Follow up respectfully. If you do not hear back in 5-7 days, send a polite follow-up. Professionals are busy professionals — be patient.',
      'Step 5: Prepare for the interview. Once referred, you will likely get an interview faster. Use the time to prepare thoroughly.',
    ],
  },
  {
    slug: 'referral-request-best-practices',
    title: 'Referral Request Best Practices: What Professionals Actually Want to See',
    description: 'Learn what makes a referral request stand out from the hundreds of cold messages professionals receive every month.',
    readTime: '4 min read',
    category: 'Best Practices',
    content: [
      'Professionals receive dozens of requests every month. Here is what makes one stand out.',
      'Be specific about the role. Do not just say "I want a job at Google." Say "I am interested in the L4 Software Engineer role on the Cloud team."',
      'Show you have done your research. Mention a specific project, blog post, or product the team has worked on. This shows genuine interest.',
      'Keep it short. Professionals are busy. Your request should be 3-4 sentences max. Respect their time.',
      'Attach your resume. Make it easy for them to assess your fit. PDF format, one page, clear formatting.',
      'Do not follow up more than once. If you do not hear back after one follow-up, move on. There are other professionals.',
    ],
  },
  {
    slug: 'employee-referral-vs-job-boards',
    title: 'Employee Referral vs Job Boards: What Changes When Someone Refers You',
    description: 'What a referral adds that a job board application does not, and how to use both.',
    readTime: '4 min read',
    category: 'Strategy',
    content: [
      'A job board puts your resume in a queue. A referral puts it in front of a person who can say why you fit.',
      'Screening: someone inside the company has already looked at your profile, so your application arrives with context.',
      'Insight: the person referring you can tell you what the team values, how interviews run and what the role really needs.',
      'Status: a referrer can often check where your application stands. A job board rarely tells you anything.',
      'Where job boards still help: they show which roles are open. Use them to find roles, then look for someone who can refer you.',
      'The bottom line: apply where you fit, and ask for a referral where you can. The two work best together.',
    ],
  },
  {
    slug: 'how-to-be-a-good-professional',
    title: 'How to Be a Good Professional: A Guide for Professionals',
    description: 'If you are a verified professional on DirectRefer, here is how to give referrals that actually help people.',
    readTime: '4 min read',
    category: 'For Professionals',
    content: [
      'Being a professional is one of the most impactful things you can do for your community. Here is how to do it well.',
      'Set realistic expectations. Tell the candidate what the process looks like at your company. How long does the review take? What happens after the referral?',
      'Be honest about fit. If the candidate is not a good fit for the role, say so politely. A rejected referral is better than a wasted interview.',
      'Follow up internally. Submit the referral through your company internal system and check on its status. Do not just submit and forget.',
      'Communicate with the candidate. Let them know when you have submitted, when you hear back, and what the next steps are. Even a "no update yet" message helps.',
      'Set a referral capacity. Only accept as many referrals as you can handle well. Quality over quantity.',
    ],
  },
  {
    slug: 'tech-job-referral-guide',
    title: 'Tech Job Referral Guide: Where to Focus Your Requests',
    description: 'How to choose companies, roles and timing when you ask for referrals.',
    readTime: '5 min read',
    category: 'Strategy',
    content: [
      'Asking for referrals takes time, for you and for the people you ask. Here is how to spend it well.',
      'Pick companies where you fit. A short list of companies whose roles match your skills beats a long list of famous names.',
      'Match the role to the person. Someone on the team you want to join can speak to your fit far better than someone in an unrelated department.',
      'Lead with skills the role asks for. Name the two or three skills from the job post that you have actually used, with one example each.',
      'Keep your profile current. Professionals look at your profile before they decide. An up-to-date resume and skills list make the decision easy.',
      'Be patient, then move on. Give a request about a week. If there is no reply, try another professional at the same company.',
    ],
  },
  {
    slug: 'referral-request-email-templates',
    title: '5 Referral Request Templates That Actually Get Responses',
    description: 'Copy-paste templates for LinkedIn messages, emails, and DirectRefer requests that professionals actually respond to.',
    readTime: '3 min read',
    category: 'Templates',
    content: [
      'Template 1: The Cold Outreach. "Hi [Name], I am [Your Name], a [Role] with [X] years of experience. I saw you work at [Company] and I am interested in the [Role] position. Would you be open to referring me? I have attached my resume for reference."',
      'Template 2: The Mutual Connection. "Hi [Name], [Mutual Contact] suggested I reach out. I am a [Role] looking to join [Company]. Your team\'s work on [Project] is exactly what I want to do. Could I get a referral?"',
      'Template 3: The Event Follow-up. "Hi [Name], we met at [Event] last week. I enjoyed our conversation about [Topic]. I am currently looking for [Role] opportunities at [Company]. Would you be able to refer me?"',
      'Template 4: The Alumni Connection. "Hi [Name], fellow [University] alum here! I noticed you are a [Role] at [Company]. I am interested in the [Role] position and would love your referral. Go [Mascot]!"',
      'Template 5: The DirectRefer Request. Use the platform\'s built-in request feature. It is designed to be concise and professional. Just fill in your target role and add a personal note.',
    ],
  },
]

const CATEGORIES = [...new Set(GUIDES.map(g => g.category))]

export default function GuidesPage() {
  const { topic } = useParams<{ topic: string }>()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = topic
      ? `${GUIDES.find(g => g.slug === topic)?.title || 'Guide'} — DirectRefer`
      : 'Career & Referral Guides — DirectRefer'
  }, [topic])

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
            <BookOpen className="h-3.5 w-3.5" /> {guide.category} &middot; {guide.readTime}
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{guide.title}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{guide.description}</p>
          <div className="mt-8 space-y-4">
            {guide.content.map((para, i) => (
              <p key={i} className="text-foreground leading-relaxed">{para}</p>
            ))}
          </div>
          <div className="mt-12 rounded-xl border border-border/50 bg-muted/30 p-6 text-center">
            <h3 className="font-semibold">Ready to put this into practice?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Find verified professionals who can refer you.</p>
            <Link to="/referral-jobs" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Browse referral jobs <ArrowRight className="h-4 w-4" />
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
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {guide.readTime}</span>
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

import { useLocation } from 'react-router'
import { useState } from 'react'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { BackButton, Button, PageHeader } from '@/components/ds'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro } from '@/components/public/parts'
import { HELP_FAQS } from '@/data/faqs'
import { SUPPORT_EMAIL } from '@/config/legal'

const FAQS = HELP_FAQS

export default function Help() {
  const inApp = useLocation().pathname !== '/help'
  const [sent, setSent] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const filteredFaqs = searchQ.trim()
    ? FAQS.filter((f) => f.q.toLowerCase().includes(searchQ.toLowerCase()) || f.a.toLowerCase().includes(searchQ.toLowerCase()))
    : FAQS

  const body = (
    <div className="grid items-start gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section aria-label="Questions" className="min-w-0">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-v3-mute" strokeWidth={1.75} aria-hidden />
          <Input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search questions" aria-label="Search FAQs" className="h-[52px] rounded-xl pl-11 text-base shadow-xs" />
        </div>
        {filteredFaqs.length === 0
          ? <p className="mt-6 text-v3-mute" role="status">No question matches that. Try another word, or write to us.</p>
          : (
            <Accordion type="single" collapsible className="mt-4">
              {filteredFaqs.map((f) => (
                <AccordionItem key={f.q} value={f.q} className="border-b border-v3-line">
                  <AccordionTrigger className="min-h-14 py-3 text-left text-base font-semibold tracking-[-0.01em]">{f.q}</AccordionTrigger>
                  <AccordionContent className="max-w-[62ch] pb-5 text-[15px] leading-relaxed text-v3-mute">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
      </section>

      <section className="surface p-5 sm:p-6" aria-labelledby="contact-support">
        <h2 id="contact-support" className="text-lg font-semibold tracking-[-0.015em]">Contact support</h2>
        <p className="mt-1 text-[15px] text-v3-mute">Write to <a href={`mailto:${SUPPORT_EMAIL}?subject=Support%20Request`} className="font-medium text-v3-ink underline underline-offset-[3px]">{SUPPORT_EMAIL}</a>. We reply on business days.</p>
        {sent ? (
          <div className="mt-5 rounded-xl bg-v3-ok-soft p-5" role="status">
            <p className="font-semibold text-v3-ok">Your email is ready to send</p>
            <p className="mt-1 text-[15px] text-v3-ink-2">Send it from your email app. We reply by email on business days. If nothing opened, write to {SUPPORT_EMAIL}.</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setSent(false)}>Write another</Button>
          </div>
        ) : (
          <form
            className="mt-5 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              const text = `Category: ${category}\n\n${message}`
              setSent(true)
              toast.success('Opening your email app')
              window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
            }}
          >
            <div className="space-y-1.5"><Label htmlFor="help-subject">Subject</Label><Input id="help-subject" required placeholder="Referral stuck in review" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="help-category">Category</Label><Input id="help-category" required placeholder="Referrals" value={category} onChange={(e) => setCategory(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="help-message">Describe the issue</Label><Textarea id="help-message" required rows={5} placeholder="What happened, and what you expected" className="resize-none" value={message} onChange={(e) => setMessage(e.target.value)} /></div>
            <Button type="submit">Write email</Button>
          </form>
        )}
      </section>
    </div>
  )

  if (!inApp) {
    return (
      <PublicFrame>
        <PageIntro title="Help and support" className="!pb-10 sm:!pb-12">Answers, guides, and a human when you need one.</PageIntro>
        <div className="in pb-28"><BackButton className="mb-6" />{body}</div>
      </PublicFrame>
    )
  }
  return (
    <div>
      <BackButton className="mb-4 hidden lg:inline-flex" />
      <PageHeader title="Help and support" description="Answers, guides, and a human when you need one." />
      {body}
    </div>
  )
}

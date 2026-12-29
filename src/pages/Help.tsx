import { useLocation } from 'react-router'
import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  BookOpen, ChevronRight, LifeBuoy, Mail, Search, Send, Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button, PageHeader, BackButton } from '@/components/ds'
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

  return (
    <div className="mx-auto max-w-4xl space-y-10 pb-12">
      <BackButton className={inApp ? 'hidden md:inline-flex' : undefined} />
      <PageHeader inBar className="mb-0 md:mb-0" title="Help & Support" description="Answers, guides, and a human when you need one" />

      {/* Email support — premium card */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="overflow-hidden border-0 bg-primary text-white ">
          <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground/15">
                <Mail className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold">Email support</h2>
                <p className="mt-1 text-sm text-white/90">{SUPPORT_EMAIL} · replies on business days</p>
              </div>
            </div>
            <Button
              variant="secondary"
              className="border-foreground/30 bg-transparent text-white hover:bg-foreground/10 shrink-0"
              onClick={() => window.location.href = `mailto:${SUPPORT_EMAIL}?subject=Support%20Request`}
            >
              Send email <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* FAQ */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold"><BookOpen className="h-4.5 w-4.5 text-primary" /> Frequently asked questions</h3>
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search FAQs…" aria-label="Search FAQs" className="h-10 pl-9" />
        </div>
        <Card className="">
          <CardContent className="px-5 py-2">
            <Accordion type="single" collapsible>
              {filteredFaqs.map((f, i) => (
                <AccordionItem key={i} value={`f${i}`}>
                  <AccordionTrigger className="text-left text-sm font-medium">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </div>

      {/* Contact form */}
      <Card className="">
        <CardContent className="p-6">
          <h3 className="flex items-center gap-2 text-base font-semibold"><LifeBuoy className="h-4.5 w-4.5 text-primary" /> Contact support</h3>
          {sent ? (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mt-5 flex flex-col items-center rounded-xl bg-success/5 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"><Zap className="h-6 w-6" /></div>
              <div className="mt-4 font-semibold">Your email is ready to send</div>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">Send it from your email app. We reply by email on business days. If nothing opened, write to {SUPPORT_EMAIL}.</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => setSent(false)}>Write another</Button>
            </motion.div>
          ) : (
            <form
              className="mt-4 grid gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                const body = `Category: ${category}\n\n${message}`
                setSent(true)
                toast.success('Opening your email app')
                window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>Subject</Label><Input required aria-label="Subject" placeholder="e.g. Referral stuck in pending" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Category</Label><Input required aria-label="Category" placeholder="e.g. Referrals" value={category} onChange={(e) => setCategory(e.target.value)} /></div>
              </div>
              <div className="space-y-1.5"><Label>Describe the issue</Label><Textarea required aria-label="Describe the issue" rows={4} placeholder="Tell us what happened and what you expected…" className="resize-none" value={message} onChange={(e) => setMessage(e.target.value)} /></div>
              <Button type="submit" className="w-fit bg-primary"><Send className="mr-1.5 h-4 w-4" aria-hidden /> Write email</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

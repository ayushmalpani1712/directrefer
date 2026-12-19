export interface Faq {
  q: string
  a: string
}

export const LANDING_FAQS: Faq[] = [
  { q: 'Is DirectRefer free for job seekers?', a: 'Yes. Creating an account, browsing professionals, and sending referral requests are completely free.' },
  { q: 'What happens after I send a referral request?', a: 'The professional receives your request with your note and resume. They can accept, pass, or message you back. You see the status change as your request moves forward.' },
  { q: 'How is this different from LinkedIn?', a: 'DirectRefer lists professionals who are open to referrals, shows who has verified their employer, and gives every request a clear status, so you are not sending cold messages.' },
  { q: 'Are referrals guaranteed?', a: 'No. A referral is an opportunity to be considered, not a guarantee of a job or interview. Professionals participate voluntarily and within their employer policies.' },
]

export const HELP_FAQS: Faq[] = [
  { q: 'How does a referral request work?', a: 'Pick a professional who is open to referrals, attach your resume and a short note, then send. The professional can accept, decline, or message you first. You are notified when the status changes.' },
  { q: 'How are professionals verified?', a: 'A professional verifies their employer with a code sent to their work email, and repeats it every 6 months. The verified badge appears only after that check. Someone without a company mailbox can ask for a profile review, which shows a separate Profile reviewed badge and does not confirm their current employer.' },
  { q: 'Does DirectRefer cost anything?', a: 'No. Creating an account, browsing professionals and sending referral requests are free.' },
  { q: 'How many requests can I send?', a: 'You can have up to five active requests at a time. When a professional declines, or a request expires, that place is free again.' },
  { q: 'What if a professional does not reply?', a: 'We remind the professional before the request expires. A pending request closes after 14 days, and you can then ask someone else.' },
  { q: 'Does a referral guarantee an interview or a job?', a: 'No. A referral means that an employee has put your application forward. The company still decides who to interview and hire.' },
  { q: 'Can I message a professional before requesting?', a: 'Start with a referral request and add your context in the note. If the professional wants to know more, they can message you about it.' },
  { q: 'Who can see my contact details and resume?', a: 'Your email and phone number stay hidden until a professional accepts your request. Your resume is stored privately and goes to the professionals you send a request to.' },
  { q: 'As a professional, how do I control request volume?', a: 'Set a monthly capacity in your profile, or switch off "open to referrals" whenever you need a break. Your monthly count starts again on the 1st of each month.' },
  { q: 'How do I delete my account?', a: 'Open Settings and choose to delete your account. Your profile is removed, and the files you uploaded are deleted from our storage.' },
]

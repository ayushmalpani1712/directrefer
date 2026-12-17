import type { Guide } from './types'

export const referralRequestEmailTemplates: Guide = {
  slug: 'referral-request-email-templates',
  title: '5 Referral Request Templates That Actually Get Responses',
  description: 'Copy-paste templates for LinkedIn messages, emails and DirectRefer requests, with notes on how to adapt each one.',
  category: 'Templates',
  published: '2026-09-04',
  updated: '2026-12-18',
  intro: [
    'A template should save you from a blank page. It should not be sent as it is. People who give referrals see the same copied messages again and again, and they can tell when only the name has changed.',
    'Each template below comes with a filled-in example and a note on when to use it. Replace everything in square brackets, read the result aloud, and remove any sentence you would not say to the person face to face.',
  ],
  sections: [
    {
      heading: 'Before you copy anything',
      blocks: [
        'Have these five things ready. If one is missing, the template will not save you:',
        { steps: [
          'The exact job title, with the link or job ID.',
          'One sentence about your current situation.',
          'One result that matches the main requirement of the role.',
          'Your reason for writing to this person.',
          'A resume in PDF format that fits the role.',
        ] },
      ],
    },
    {
      heading: 'Template 1: The cold outreach',
      blocks: [
        'Use this when you have no connection to the person. It has to do the most work, so it needs the strongest evidence.',
        { label: 'Template', template: 'Hi [Name],\n\nI am a [current role] with [X] years of experience in [main skill]. I would like to apply for the [job title] role in [location] (job ID [number]), and I saw that you work on [team or area].\n\nThe post asks for [key requirement]. At [company or project], I [what you did], which [what changed].\n\nWould you be comfortable referring me? If you feel it is not a match, I would be glad to know why. My resume is attached.\n\nThank you,\n[Your name]' },
        { label: 'Filled in', template: 'Hi Neha,\n\nI am a QA engineer with three years of experience in test automation. I would like to apply for the SDET role in Pune (job ID 5520), and I saw that you work on the mobile team.\n\nThe post asks for Appium experience. At my current company, I automated 140 regression tests for our Android app, which took our release testing from three days to one.\n\nWould you be comfortable referring me? If you feel it is not a match, I would be glad to know why. My resume is attached.\n\nThank you,\nImran' },
      ],
    },
    {
      heading: 'Template 2: The mutual connection',
      blocks: [
        'Use this when someone you both know suggested the contact. Ask that person for permission first. Put their name in the first line, because it is the reason your message will be opened.',
        { label: 'Template', template: 'Hi [Name],\n\n[Mutual contact] suggested that I write to you. We [how you know each other], and [he/she/they] mentioned that you work at [company].\n\nI am applying for the [job title] role (job ID [number]). My background is in [area], and most recently I [one relevant result].\n\nCould you refer me, or tell me who would be the right person to ask? I have attached my resume.\n\nThanks,\n[Your name]' },
        'Do not stretch the connection. If you met your mutual contact once at an event, say that. They may well compare notes.',
      ],
    },
    {
      heading: 'Template 3: The event follow-up',
      blocks: [
        'Use this within two or three days of a meetup, conference or webinar, while the person still remembers it. Mention one specific thing that was said.',
        { label: 'Template', template: 'Hi [Name],\n\nIt was good to meet you at [event] on [day]. What you said about [specific topic] stayed with me, especially [detail].\n\nI mentioned that I am looking for [type of role]. I have since found the [job title] opening at [company] (job ID [number]), and it fits my work on [relevant project].\n\nWould you be open to referring me? I have attached my resume and can send anything else you need.\n\nBest,\n[Your name]' },
        'If you only attended a talk and did not speak to the person, change the first line to "I attended your talk at [event]". A small false claim is an easy way to lose trust.',
      ],
    },
    {
      heading: 'Template 4: The alumni connection',
      blocks: [
        'Use this when you share a college, a bootcamp or a past employer. A shared background earns you a first read, but it does not replace evidence.',
        { label: 'Template', template: 'Hi [Name],\n\nI studied [course] at [college] and finished in [year]. I saw that you were there too, and that you now work as a [role] at [company].\n\nI am applying for the [job title] role (job ID [number]). During [internship, job or project], I [what you did and what changed].\n\nWould you be willing to refer me? If you have five minutes, I would also like to hear how you moved from [college] into [field].\n\nThank you,\n[Your name]' },
        { label: 'Filled in, for a fresher', template: 'Hi Vivek,\n\nI studied computer science at the same college as you and finished this June. I saw that you now work as a software engineer at a payments company.\n\nI am applying for the Graduate Engineer role (job ID 3307). For my final-year project, I built a hostel complaint app that the wardens still use, with about 900 complaints logged so far.\n\nWould you be willing to refer me? If you have five minutes, I would also like to hear how you prepared in your last year.\n\nThank you,\nDivya' },
        'Freshers can find more advice on the page for [freshers](/for/freshers), and management students on the page for [MBA students](/for/mba-students).',
      ],
    },
    {
      heading: 'Template 5: The DirectRefer request',
      blocks: [
        'On DirectRefer, your profile and resume travel with the request, so the note can be shorter. Do not repeat your resume. Use the space for the role, the match and the question.',
        { label: 'Template', template: 'Hi [Name], I would like to be referred for [job title] in [location] (job ID [number]). The main requirement is [requirement], and I have [one line of evidence]. I can join in [notice period]. Is this something you would be comfortable with?' },
        { label: 'Filled in', template: 'Hi Sameer, I would like to be referred for Product Analyst in Bengaluru (job ID 8842). The main requirement is SQL and experiment analysis, and I ran 11 pricing tests last year at a subscription business. I can join in 30 days. Is this something you would be comfortable with?' },
        'You can have five active requests at a time, and a pending one closes after 14 days. You will see the status change when the professional accepts or declines. Contact details are shared only after a request is accepted.',
      ],
    },
    {
      heading: 'Subject lines for email',
      blocks: [
        'The subject should say what the email is about. Clever lines look like advertising.',
        { list: [
          'Referral request: [job title], job ID [number]',
          '[Mutual contact] suggested I write: [job title] role',
          'Fellow [college] graduate, question about the [job title] role',
          'Following up from [event]: [job title] opening',
        ] },
      ],
    },
    {
      heading: 'Follow-up and thank-you messages',
      blocks: [
        { label: 'One follow-up, after five to seven days', template: 'Hi [Name], I wanted to check whether you saw my note about the [job title] role. Since then, I have [something new, such as a finished project]. If now is not a good time, that is completely fine.' },
        { label: 'After someone agrees', template: 'Thank you, [Name]. Here is everything in one place: job link [link], my resume (attached), and the email address for the application [email]. If it helps, here is a short summary you can paste: [two sentences about your match]. Should I wait for your referral before I apply?' },
        { label: 'After someone declines', template: 'Thank you for telling me, [Name]. The point about [their advice] is useful, and I will work on it. I appreciate your time.' },
        { label: 'After the result', template: 'Hi [Name], a quick update: I [got the offer / did not get through] for the [job title] role. Thank you again for referring me. If I can ever return the favour, please ask.' },
        'The last two are the ones most people forget. A polite answer to a no is how you get a yes next time.',
      ],
    },
    {
      heading: 'What to remove from your draft',
      blocks: [
        { list: [
          '"Respected Sir/Madam". Use their name.',
          '"Any suitable opening". Name the role.',
          '"Kindly do the needful". Say what you need.',
          '"I am passionate and hard-working". Show one result instead.',
          'Your full career history. That is what the resume is for.',
          'Attachments other than your resume, unless they asked for them.',
        ] },
        'If your background does not match the job title, for example because you are moving from support to product, explain the link in one sentence. The page for [career switchers](/for/career-switchers) has ideas for this.',
      ],
    },
    {
      heading: 'Put one to use today',
      blocks: [
        'Choose one role, pick the template that fits your situation, and spend fifteen minutes making it yours. Then check it against our [best practices](/guides/referral-request-best-practices) and send it to one person. To find someone, start with a company page, such as [Paytm](/referral/paytm), [IBM India](/referral/ibm-india) or [Atlassian](/referral/atlassian-india), or look through all [companies](/referral).',
      ],
    },
  ],
}

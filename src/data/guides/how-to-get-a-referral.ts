import type { Guide } from './types'

export const howToGetAReferral: Guide = {
  slug: 'how-to-get-a-referral',
  title: 'How to Get an Employee Referral at Top Tech Companies',
  description: 'A step-by-step guide to requesting and receiving employee referrals that actually lead to interviews.',
  category: 'Getting Started',
  published: '2026-09-04',
  updated: '2026-12-18',
  intro: [
    'A referral puts your application in front of a person who can speak for you, instead of leaving it in a queue. It does not replace being qualified, and it does not guarantee an interview. What it does is give a recruiter a reason to open your resume and a name to ask about you.',
    'Most people get referrals wrong in the same way: they message fifty strangers with one line, get silence, and decide that referrals only work for people with connections. This guide shows the slower approach that works better, from choosing a role to thanking the person who helped you.',
  ],
  sections: [
    {
      heading: 'What a referral does, and what it does not do',
      blocks: [
        'When an employee refers you, they usually submit your details through an internal tool and attach a note. Your application is then marked as referred. Recruiters tend to look at referred applications with more attention, because a colleague has already done a first check.',
        'The limits matter just as much:',
        { list: [
          'A referral does not skip the interview. You still go through the same rounds as everyone else.',
          'It does not fix a poor match. If the role needs five years of backend work and you have one, a referral only makes the rejection quicker.',
          'It is not free for the person giving it. Their name is attached to yours, so they need to feel comfortable before they say yes.',
        ] },
        'Keep that last point in mind for the rest of this guide. Every step below is about making it easy and safe for someone to put their name next to yours.',
      ],
    },
    {
      heading: 'Step 1: Pick the role before you pick the person',
      blocks: [
        'Do not start by asking people if there are "any openings". That hands your research to a stranger. Open the careers page of the company, read the job posts, and choose one or two that you could defend in an interview.',
        'For each role, write down the job title, the link or job ID, the location, and the three requirements that appear most important. Then write one line of evidence next to each requirement. For example, if the post asks for experience with REST APIs, your line might be: "Built the order API for our college fest site, used by 600 students over three days."',
        'If you cannot fill in two of the three lines, pick another role. You have just saved yourself and a professional some time.',
      ],
    },
    {
      heading: 'Step 2: Get your profile and resume ready',
      blocks: [
        'The first thing a professional does after reading your message is open your profile. If it is empty, the conversation ends there. Before you contact anyone, check the following:',
        { list: [
          'Your headline says what you do, not what you want. "Frontend developer, React and TypeScript" is better than "Looking for opportunities".',
          'Your resume is a PDF, one page if you have under five years of experience, with your most relevant work in the top half.',
          'Each bullet starts with what you did and ends with what changed because of it.',
          'Your skills list contains things you can talk about for five minutes. Remove the rest.',
          'Links work. Open each one in a private browser window to make sure it does not need your login.',
        ] },
        'On DirectRefer you can import your resume to fill most of your profile, then correct anything that came through wrong. Always read the result, because a wrong date looks careless to the person checking it.',
      ],
    },
    {
      heading: 'Step 3: Find the right professional',
      blocks: [
        'The best person to ask is not the most senior one. It is someone close enough to the role to understand your work and with enough time to reply. In rough order of usefulness:',
        { steps: [
          'Someone on the team that is hiring, or a team beside it.',
          'Someone who does the same kind of job elsewhere in the company.',
          'Someone who shares a college, a previous employer or a community with you.',
          'Anyone at the company who has said they are open to giving referrals.',
        ] },
        'The fourth group is often underrated. A person who has chosen to be available is far more likely to answer than a perfect match who never reads messages. On DirectRefer, professionals switch on "open to referrals" and set how many they can handle each month, so you are only asking people who have agreed to be asked.',
        'You can start from a company page, such as [Google India](/referral/google-india), [Flipkart](/referral/flipkart) or [Razorpay](/referral/razorpay), or look through the full [company list](/referral).',
      ],
    },
    {
      heading: 'Step 4: Write a request that can be answered in one minute',
      blocks: [
        'A good request answers four questions: who are you, which role, why do you fit, and what exactly are you asking for. Four or five sentences are enough.',
        { label: 'A request that works', template: 'Hi Priya, I am a backend developer with two years at a logistics startup, working mostly in Go and PostgreSQL. I would like to apply for the Software Engineer II role on the payments team (job ID 48213). I recently rebuilt our billing service, which cut failed invoices from about 40 a week to fewer than 5. Would you be comfortable referring me, or telling me if you think I am not a fit? My resume is attached.' },
        'Notice what it does. The role is exact, so Priya does not have to search. There is one piece of evidence, with numbers that the writer can explain. And it gives her an easy way to say no, which makes it easier to reply at all.',
        { label: 'A request that gets ignored', template: 'Hello sir/madam, I am looking for a job change. Kindly refer me for any suitable opening in your esteemed organisation. Please find my resume.' },
        'This one asks the reader to find the role, judge the fit and write the case, all for someone they have never met. For more examples, see our [referral request templates](/guides/referral-request-email-templates).',
      ],
    },
    {
      heading: 'Step 5: Follow up once, politely',
      blocks: [
        'People miss messages. If you have heard nothing after five to seven days, send one short follow-up that adds something new instead of repeating the request.',
        { label: 'Follow-up', template: 'Hi Priya, just checking whether you saw my note about the Software Engineer II role. I have since added a short write-up of the billing project to my profile in case it helps. If this is not a good time, no problem at all.' },
        'If there is still no answer, move on to someone else. On DirectRefer, a professional gets a reminder before a pending request expires, and the request closes by itself after 14 days, which frees the slot for you to ask another person. You can have up to five active requests at a time, so choose them with care.',
      ],
    },
    {
      heading: 'Step 6: After someone says yes',
      blocks: [
        'Reply the same day. Send whatever they need in one message: your resume, the job link, the email address you want on the application, and two or three lines they can paste into the referral form. Writing that note for them is not pushy. It saves them time and makes sure your strongest point is included.',
        'Ask whether you should apply yourself or wait. At some companies the referral must be submitted before your own application, otherwise it may not be linked to you. The employee will know, or can check.',
        'Then prepare as if the interview is happening. Ask one good question about the team, such as "What would a new person on the team be expected to handle in the first three months?" The answer will help you more than general interview tips.',
      ],
    },
    {
      heading: 'Common mistakes to avoid',
      blocks: [
        { list: [
          'Asking several people at the same company for the same role without telling them. They may all submit you, which creates confusion.',
          'Offering money for a referral. It puts the employee at risk of breaking company policy.',
          'Exaggerating your experience. The person who referred you will hear about it.',
          'Disappearing after the result. Tell the professional who referred you what happened, even if it is a no.',
        ] },
      ],
    },
    {
      heading: 'A one-week plan',
      blocks: [
        { steps: [
          'Day 1: Choose two roles and write your three lines of evidence for each.',
          'Day 2: Fix your resume and profile using the checklist above.',
          'Day 3: Find two or three professionals for each role.',
          'Day 4: Send your first requests, each one written for that person.',
          'Day 5 and 6: Prepare for interviews while you wait.',
          'Day 7: Review the replies, then improve your message before sending more.',
        ] },
        'If you are early in your career, our page for [freshers](/for/freshers) covers how to ask when you have little work experience. If you are moving into a new field, start with the page for [career switchers](/for/career-switchers).',
      ],
    },
  ],
}

import type { Guide } from './types'

export const techJobReferralGuide: Guide = {
  slug: 'tech-job-referral-guide',
  title: 'Tech Job Referral Guide: Where to Focus Your Requests',
  description: 'How to choose companies, roles and timing when you ask for referrals.',
  category: 'Strategy',
  published: '2026-09-04',
  updated: '2026-12-18',
  intro: [
    'Asking for referrals takes time, for you and for the people you ask. Most job seekers spend that time badly. They aim at the five most famous companies, ask whoever replies first, and run out of energy after two weeks.',
    'This guide is about focus. It helps you build a short list of companies, match the role to the right person, choose a good moment, and know when to stop and try something else. The examples are for technology jobs in India, but the method works for other fields too.',
  ],
  sections: [
    {
      heading: 'Build a list of companies in three groups',
      blocks: [
        'A list of famous names is not a plan. Build one with ten to fifteen companies, split into three groups:',
        { list: [
          'Stretch: three or four companies where you meet most, but not all, of the requirements.',
          'Match: six to eight companies whose job posts read like a description of your current work.',
          'Safe: two or three companies where you are clearly qualified and would still be happy to work.',
        ] },
        'Most of your requests should go to the middle group. Those are the roles where a professional can say "yes, this fits" without stretching the truth, which is exactly what they want to be able to say.',
      ],
    },
    {
      heading: 'Choose by type of company, not only by name',
      blocks: [
        'Companies of the same type often hire in similar ways, so preparation for one helps with the next. Some broad types to think about:',
        { list: [
          'IT services and consulting, such as [TCS](/referral/tcs), [Infosys](/referral/infosys) and [Cognizant](/referral/cognizant-india). They usually have many roles across many cities, and client projects shape what you work on.',
          'Global technology companies with teams in India, such as [Google](/referral/google-india), [Microsoft](/referral/microsoft-india) and [Adobe](/referral/adobe-india). Expect structured interviews and clearly defined levels.',
          'Indian product companies, such as [Flipkart](/referral/flipkart), [Swiggy](/referral/swiggy) and [Razorpay](/referral/razorpay). Teams often look for people who have owned something from start to finish.',
          'Software product firms, such as [Zoho](/referral/zoho) and [Freshworks](/referral/freshworks). Product thinking and customer focus are worth showing.',
          'Banks and financial firms with technology centres, such as [Goldman Sachs](/referral/goldman-sachs-india) and [JP Morgan](/referral/jp-morgan-india). Reliability and careful work matter a great deal.',
        ] },
        'These are general patterns, not rules. Teams inside one company can be very different, and an employee can tell you far more than any guide.',
      ],
    },
    {
      heading: 'Match the role to your evidence',
      blocks: [
        'Take a job post and draw two columns. On the left, write its main requirements. On the right, write the best thing you have done for each one. Use real work: a job, an internship, a freelance project, an open-source change, a college project that people used.',
        { label: 'Example for a frontend role', template: 'React and TypeScript: rebuilt the account settings pages at work, in use since March.\nPerformance: cut the first load of our dashboard from 6 seconds to under 3 by splitting the bundle.\nAccessibility: fixed keyboard navigation in our date picker. I am still learning screen reader testing.\nTeamwork: reviewed code for two interns.' },
        'Two good lines mean the role belongs in your match group. One means stretch. None means that you should not spend a request on it yet. The honest note about what you are still learning is worth keeping. It makes the rest more believable.',
      ],
    },
    {
      heading: 'Match the person to the role',
      blocks: [
        'Someone on the team that is hiring can speak about your fit far better than someone in another department. If you cannot find that person, look for the same kind of job in a different team. A backend engineer can judge backend work anywhere in the company.',
        'Level matters too. Ask someone at the level you are applying for, or one or two levels above it. They remember the interviews, and they are easier to reach than a director.',
        { steps: [
          'Same team and same kind of work.',
          'Same kind of work in another team.',
          'Shared background, such as a college or an earlier employer.',
          'Any employee who is open to giving referrals.',
        ] },
        'Go down this list, but do not spend a week looking for the perfect person. A willing contact at step four is worth more than a silent one at step one.',
      ],
    },
    {
      heading: 'Get the timing right',
      blocks: [
        { list: [
          'New job posts come first. A role posted this week is more likely to be open next week than one posted three months ago.',
          'Check that the job is still on the careers page of the company on the day you send your request.',
          'Weekday mornings are a sensible time to write. Late on Friday is not.',
          'Budgets and hiring plans often change around the start of a financial year, which is April for many Indian companies. It is a good time to check for new roles.',
          'Know your notice period and say it. A person who can join in 30 days and one who needs 90 may suit different openings.',
        ] },
        'Do not wait for the perfect season. Good roles open all year, and a ready resume is worth more than a lucky month.',
      ],
    },
    {
      heading: 'Lead with the skills that the role asks for',
      blocks: [
        'Name the two or three skills from the job post that you have actually used, with one example. Leave out the rest. A list of twenty technologies makes the reader wonder which ones are real.',
        { label: 'A focused request', template: 'Hi Kavya, I saw the Data Engineer opening in Hyderabad (job ID 20915), and you seem to work on the same platform. I have spent three years building pipelines in Python and Spark. Last year I moved 30 daily jobs to Airflow, and failed runs went from weekly to about one a month. Could you refer me, or point me to someone closer to the team? I can join in 45 days.' },
        'For more wording like this, see the [request templates](/guides/referral-request-email-templates).',
      ],
    },
    {
      heading: 'Spread your requests',
      blocks: [
        'You can have five active requests on DirectRefer at a time. Treat them like a small budget. A balanced week might be one stretch, three matches and one safe choice, at five different companies.',
        'Avoid sending three requests to three people at the same company for the same job. If you do have a good reason to ask a second person, for example because the first has not answered, tell them so.',
        'Give each request about a week. If there is no answer, send one follow-up. If there is still no answer, use the slot for someone else.',
      ],
    },
    {
      heading: 'Read your results and adjust',
      blocks: [
        'After ten requests, look at where things stop:',
        { list: [
          'No replies at all: the message or the profile is the problem. Shorten the message, add evidence and complete your profile.',
          'Replies, but mostly no: you are aiming at roles that do not match. Move your list one step down, or close the gap that people mention.',
          'Referred, but no interviews: your resume does not support the referral. Put the most relevant work in the top half.',
          'Interviews, but no offers: referrals are not your problem now. Spend your time on interview practice.',
        ] },
        'Changing one thing at a time makes it clear what helped.',
      ],
    },
    {
      heading: 'Where to go from here',
      blocks: [
        'Write your list of companies today, even if it is rough. Then choose one match role and find one person. If you are in your final year or just graduated, read the page for [freshers](/for/freshers). If you are finishing a management degree and want product or consulting roles, see the page for [MBA students](/for/mba-students). You can look through all the companies on the [referral page](/referral), and any roles that recruiters have posted are listed under [referral jobs](/referral-jobs).',
      ],
    },
  ],
}

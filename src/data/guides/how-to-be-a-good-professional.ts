import type { Guide } from './types'

export const howToBeAGoodProfessional: Guide = {
  slug: 'how-to-be-a-good-professional',
  title: 'How to Be a Good Professional: A Guide for Professionals',
  description: 'If you are a professional on DirectRefer, here is how to give referrals that actually help people.',
  category: 'For Professionals',
  published: '2026-09-04',
  updated: '2026-12-18',
  intro: [
    'Giving a referral takes a few minutes of your day and can change the direction of someone else\'s year. It also puts your name next to theirs. Both facts are worth taking seriously.',
    'This guide is for people who refer others: how to decide whom to help, how to say no kindly, what to write in the referral note, and how to do all of this without it taking over your week.',
  ],
  sections: [
    {
      heading: 'Check your company policy first',
      blocks: [
        'Before you refer anyone, spend ten minutes on the referral rules of your own employer. They differ more than people expect. Look for answers to these questions:',
        { list: [
          'Can you refer someone you have not worked with? Many companies allow it, as long as you say so on the form.',
          'Must the referral come before the candidate applies?',
          'Is there a limit on how many people you can refer in a month or for one role?',
          'Are some roles or relationships excluded, such as family members or jobs on your own team?',
          'What may you share with the candidate about the process?',
        ] },
        'If the policy does not allow something, the answer to the candidate is simple and needs no apology: "My company does not let me do that." Never accept money or gifts for a referral.',
      ],
    },
    {
      heading: 'Set a capacity you can keep',
      blocks: [
        'It is better to help two people properly than to accept ten and disappoint eight. Decide how many referrals you can handle in a month, including the messages around them, and set that number on your profile. On DirectRefer, you choose a monthly limit and can switch off new requests whenever you need a break.',
        'If you are going on leave or have a busy quarter ahead, turn off "open for referrals" before requests begin to pile up. Candidates can have only five active requests at a time, so one that sits unanswered with you is a slot they cannot use elsewhere. Pending requests close after 14 days, but an early answer is kinder.',
      ],
    },
    {
      heading: 'Decide in five minutes',
      blocks: [
        'You do not need to interview the candidate. You need enough to be honest on the form. A quick review can look like this:',
        { steps: [
          'Open the job post and note the top three requirements.',
          'Read the resume once, looking only for those three things.',
          'Look at one link, such as a project, portfolio or repository.',
          'Ask yourself: if the recruiter called me about this person, what would I say?',
        ] },
        'If you have a truthful sentence for the last question, you can refer. If you are almost there, ask the candidate one question, such as "Which part of this project did you build yourself?" If you have nothing to say, it is a no.',
        'Try to judge the work and not the name of the college or the last employer. People who lack a network are often the ones for whom your referral matters most.',
      ],
    },
    {
      heading: 'How to say no in a way that helps',
      blocks: [
        'A clear no is a favour. It lets the candidate move on, and one useful sentence can improve their next ten requests. Keep it short, be specific about the role and leave the person out of it.',
        { label: 'When the match is not there', template: 'Thanks for writing, and for sending the job link. I am going to pass on this one, because the role needs hands-on Kubernetes experience and I could not find it in your resume. If you have used it, add it near the top. I think you would be closer to the Cloud Support role that is open now.' },
        { label: 'When you have no time', template: 'Thanks for reaching out. I have reached my limit for referrals this month and do not want to keep you waiting. Please ask someone else, and good luck.' },
        'Avoid "I will see what I can do" if you do not plan to act. A candidate may stop looking because they believe you are working on it.',
      ],
    },
    {
      heading: 'Write a referral note that a recruiter can use',
      blocks: [
        'Most referral forms have a comment box. Leaving it empty wastes the best part of the referral. Three sentences are enough: how you know the person, the evidence that matches the role, and any honest limit on what you know.',
        { label: 'If you have worked with them', template: 'I worked with Arjun for 18 months at my previous company. He owned the checkout service and was the person we called when it broke. He is strong in Java and system design, and I would work with him again.' },
        { label: 'If you have not worked with them', template: 'I have not worked with Sana, but I reviewed her profile and spoke with her by message. Her last project, a claims dashboard used by 40 agents, is very close to what this team is building. I think she is worth a first call.' },
        'The second note is just as useful as the first, because the recruiter knows how much weight to give it. Never claim to have worked with someone when you have not.',
      ],
    },
    {
      heading: 'Set expectations with the candidate',
      blocks: [
        'Most stress on the other side comes from not knowing. When you accept, send one message that covers the basics:',
        { label: 'After you accept', template: 'Happy to refer you. I will submit it by Thursday. Please do not apply on the website before that, because our system links only the first entry. After I submit, you should get an email from our hiring team. I will not be able to see interview feedback, and a referral does not guarantee a call. If you have heard nothing after three weeks, assume it did not move forward.' },
        'Change the details so that they are true for your company. If you do not know how long it takes, say that.',
      ],
    },
    {
      heading: 'Close the loop',
      blocks: [
        'After you submit the referral, update the request so that the candidate can see it. If you learn something later, pass it on, even when the news is only "The role has been paused." A message of one line prevents five messages asking for updates.',
        'You are not responsible for the result. If the candidate is rejected, you did your part. Do not push the recruiter for a different decision, and do not share internal comments with the candidate. You can say, "They went ahead with someone who had more experience in payments," if that is already public or the recruiter has agreed to share it.',
      ],
    },
    {
      heading: 'Protect yourself and the candidate',
      blocks: [
        { list: [
          'Do not share interview questions, internal documents or salary data that is not public.',
          'Keep the resume to yourself and the hiring system. Do not forward it to group chats.',
          'Be careful with personal details. You never need a candidate\'s identity number or bank information to refer them.',
          'If someone pressures you, is rude or sends something false, decline and report it. You do not owe anyone a referral.',
          'Keep the conversation on the platform until you are comfortable sharing contact details.',
        ] },
      ],
    },
    {
      heading: 'Make your profile useful to candidates',
      blocks: [
        'Good profiles bring better requests. A few lines can filter out most of the poor matches:',
        { list: [
          'Your company and role, kept up to date.',
          'The kinds of roles you can refer for, such as "backend and data roles in Bengaluru".',
          'What you want to see in a request, such as "job ID, resume and one project".',
          'What you cannot help with, such as internships or roles in other countries.',
        ] },
        'Verify your employer with your work email or a company ID card, so candidates can see that you really work there. On DirectRefer, the verified badge appears only after that check.',
      ],
    },
    {
      heading: 'A simple monthly routine',
      blocks: [
        { steps: [
          'Set your capacity for the month.',
          'Pick one fixed time each week, such as Friday after lunch, to read requests.',
          'Answer every request in that session with a yes, a no or one question.',
          'Submit the referrals you accepted and update their status.',
          'At the end of the month, check how it felt, then adjust the number.',
        ] },
        'Twenty minutes a week is enough to help several people a year. To see things from the other side, read what we tell candidates in [referral request best practices](/guides/referral-request-best-practices) and [how to get a referral](/guides/how-to-get-a-referral). If you work at a company such as [Zoho](/referral/zoho), [Accenture](/referral/accenture-india) or [Wipro](/referral/wipro), candidates are looking for someone like you. And if you are thinking about your own next step, the page for [experienced professionals](/for/experienced) is a good place to begin.',
      ],
    },
  ],
}

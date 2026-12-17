export type GuideBlock = string | { list: string[] } | { steps: string[] } | { template: string; label: string }

export interface GuideSection {
  heading: string
  blocks: GuideBlock[]
}

export interface Guide {
  slug: string
  title: string
  description: string
  category: string
  published: string
  updated: string
  intro: string[]
  sections: GuideSection[]
}

export const GUIDE_AUTHOR = {
  name: 'Ayush Malpani',
  role: 'Founder, DirectRefer',
  url: 'https://linkedin.com/in/direct-refer',
}

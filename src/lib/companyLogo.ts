const LOGOS: [RegExp, string][] = [
  [/\baccenture\b/, 'accenture.png'],
  [/\badobe\b/, 'adobe.png'],
  [/\bairbnb\b/, 'airbnb.png'],
  [/\bamazon\b|\baws\b/, 'amazon.png'],
  [/\bapple\b/, 'apple.png'],
  [/\batlassian\b/, 'atlassian.png'],
  [/\bcapgemini\b/, 'capgemini.png'],
  [/\bcognizant\b/, 'cognizant.png'],
  [/\bdeloitte\b/, 'deloitte.png'],
  [/\bexl\b/, 'exl.png'],
  [/\bflipkart\b/, 'flipkart.png'],
  [/\bgoogle\b/, 'google.png'],
  [/\bhitachi\b/, 'hitachi.png'],
  [/\binfosys\b/, 'infosys.png'],
  [/\bmeta\b|\bfacebook\b/, 'meta.jpg'],
  [/\bmicrosoft\b/, 'microsoft.png'],
  [/\bnetflix\b/, 'netflix.png'],
  [/\bonecard\b|\bfpl technologies\b/, 'onecard.png'],
  [/\boracle\b/, 'oracle.png'],
  [/\bsalesforce\b/, 'salesforce.png'],
  [/\bshopify\b/, 'shopify.png'],
  [/\bstripe\b/, 'stripe.png'],
  [/\btech mahindra\b/, 'techmahindra.png'],
  [/\buber\b/, 'uber.png'],
  [/\bwipro\b/, 'wipro.png'],
]

export function companyLogo(name: string | null | undefined): string | null {
  const key = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  if (!key) return null
  const hit = LOGOS.find(([pattern]) => pattern.test(key))
  return hit ? `/company-logos/${hit[1]}` : null
}

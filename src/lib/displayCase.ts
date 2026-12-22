const SHORT_FORMS = new Set([
  'SAP', 'FICO', 'HANA', 'ERP', 'CRM', 'MBA', 'BBA', 'BCA', 'MCA', 'BSC', 'MSC', 'PHD', 'CA', 'CFA', 'CPA', 'CS', 'PMP',
  'IT', 'HR', 'AI', 'ML', 'UI', 'UX', 'QA', 'BI', 'API', 'SQL', 'CSS', 'HTML', 'AWS', 'GCP', 'SEO', 'KYC', 'AML', 'CDD', 'GST', 'ISO',
  'USA', 'UK', 'UAE', 'NCR', 'NISM', 'SEBI', 'NSE', 'BSE', 'KPMG', 'PWC', 'IBM', 'TCS', 'HCL', 'IIT', 'IIM', 'NIT', 'AKTU', 'HDFC', 'ICICI', 'SBI', 'RBI',
])
const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with'])

export function displayCase(text: string): string {
  if (!/[A-Z]{2}/.test(text) || /[a-z]/.test(text)) return text
  let first = true
  return text.replace(/[A-Z]+/g, (word) => {
    const start = first
    first = false
    if (word.length === 1 || SHORT_FORMS.has(word)) return word
    const lower = word.toLowerCase()
    if (!start && SMALL_WORDS.has(lower)) return lower
    return word[0] + lower.slice(1)
  })
}

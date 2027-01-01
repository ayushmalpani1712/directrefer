import { Link } from 'react-router'
import { PublicBrand } from '@/components/public/PublicHeader'
import { operatorLine, SUPPORT_EMAIL } from '@/config/legal'
import { useAuth } from '@/context/AuthContext'

export function PublicFooter() {
  const { user } = useAuth()
  const groups = [
    { title: 'Product', links: [['/app/professionals', 'Browse professionals'], ['/referral-jobs', 'Referral jobs'], ['/guides', 'Guides']] },
    { title: 'Company', links: [['/about', 'About us'], ['/contact', 'Contact'], ['https://linkedin.com/in/direct-refer', 'LinkedIn'], ['https://x.com/directrefer', 'X']] },
    { title: 'Support', links: [['/help', 'Help centre'], user ? ['/dashboard', 'Dashboard'] : ['/login', 'Sign in']] },
    { title: 'Legal', links: [['/privacy', 'Privacy policy'], ['/terms', 'Terms of service'], ['/cookies', 'Cookie policy']] },
  ]
  return (
    <footer className="foot">
      <div className="in">
        <div className="foot__top">
          <div>
            <PublicBrand dark />
            <p>Ask for the referral, without the awkward cold DM.</p>
          </div>
          <nav aria-label="Footer">
            {groups.map((g) => (
              <div key={g.title}>
                <h3>{g.title}</h3>
                <ul>
                  {g.links.map(([to, label]) => (
                    <li key={to}>
                      {to.startsWith('http')
                        ? <a href={to} target="_blank" rel="noopener noreferrer">{label}</a>
                        : <Link to={to} viewTransition>{label}</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="legal">&copy; {new Date().getFullYear()} {operatorLine()}. Write to <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-[3px]">{SUPPORT_EMAIL}</a>. Made with care in India.</p>
      </div>
    </footer>
  )
}

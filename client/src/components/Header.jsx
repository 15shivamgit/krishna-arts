import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

const links = [
  ['/', 'home'],
  ['/shop', 'shop'],
  ['/custom-order', 'custom'],
  ['/about', 'about'],
  ['/contact', 'contact'],
]

export default function Header() {
  const { t, i18n } = useTranslation()

  const toggleLanguage = () => {
    const next = i18n.language === 'en' ? 'hi' : 'en'
    i18n.changeLanguage(next)
    localStorage.setItem('lang', next)
  }

  return (
    <header className="sticky top-0 z-10 border-b border-gold-light bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="text-xl font-semibold text-gold">{t('brand')}</Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          {links.map(([to, key]) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => (isActive ? 'font-medium text-gold' : 'hover:text-gold')}>
              {t(`nav.${key}`)}
            </NavLink>
          ))}
          <NavLink to="/cart" className="hover:text-gold">{t('nav.cart')}</NavLink>
          <NavLink to="/login" className="hover:text-gold">{t('nav.login')}</NavLink>
          <button onClick={toggleLanguage} className="rounded border border-gold px-2 py-1 text-gold hover:bg-gold-light">
            {t('language')}
          </button>
        </nav>
      </div>
    </header>
  )
}

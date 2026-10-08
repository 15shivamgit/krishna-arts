import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-gold-light bg-gold-light/40 py-6 text-center text-sm text-gray-600">
      <p>{t('footer.tagline')}</p>
      <p>© {new Date().getFullYear()} {t('brand')}. {t('footer.rights')}</p>
    </footer>
  )
}

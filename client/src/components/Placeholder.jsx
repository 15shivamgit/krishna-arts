import { useTranslation } from 'react-i18next'

// Empty page used until the real page is built in a later phase
export default function Placeholder({ titleKey }) {
  const { t } = useTranslation()
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">{t(`pages.${titleKey}`)}</h1>
      <p className="text-gray-500">{t('comingSoon')}</p>
    </section>
  )
}

import { useTranslation } from 'react-i18next'
import useHealth from '../hooks/useHealth'

export default function Home() {
  const { t } = useTranslation()
  const health = useHealth()

  return (
    <section>
      <h1 className="mb-4 text-3xl font-semibold text-gold">{t('brand')}</h1>
      <p className="mb-6 text-gray-600">{t('footer.tagline')}</p>
      <div className="max-w-sm rounded border border-gold-light p-4">
        <h2 className="mb-1 font-medium">{t('health.title')}</h2>
        {health.status === 'loading' && <p>{t('health.loading')}</p>}
        {health.status === 'ok' && <p className="text-green-700">{t('health.ok')}</p>}
        {health.status === 'error' && <p className="text-red-600">{t('health.error')}</p>}
      </div>
    </section>
  )
}

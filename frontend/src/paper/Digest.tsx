import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { digestsQuery, type Digest } from './feeds'

/** What an agent wrote after reading the abstract of one paper; nothing while the app speaks English (it is written in Vietnamese). */
export function useDigest(key: string): Digest | undefined {
  const { i18n } = useTranslation()
  const { data } = useQuery(digestsQuery)
  return i18n.language === 'en' ? undefined : data?.[key]
}

export function DigestText({ d }: { d: Digest }) {
  const { t } = useTranslation()
  return (
    <div className="np-digest" lang="vi">
      <p>{d.s}</p>
      <p><b>{t('paper.good_for')}</b> {d.u}</p>
      <small>{t('paper.digest_by', { by: d.by })}</small>
    </div>
  )
}

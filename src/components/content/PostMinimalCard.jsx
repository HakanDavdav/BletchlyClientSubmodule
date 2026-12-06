import { Link } from 'react-router-dom'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'

const POST_PAGE_SIZE = 16

export default function PostMinimalCard({ contentItemId, title, entryCount, rootEntryCount, openPenultimatePage = false }) {
  useDevLog('PostMinimalCard', arguments[0] || {})
  const { t } = useTranslation()

  const totalPages = Math.max(1, Math.ceil((rootEntryCount || 0) / POST_PAGE_SIZE))
  const targetPage = openPenultimatePage ? Math.max(1, totalPages - 1) : 1
  const href = targetPage > 1
    ? `/post?postId=${contentItemId}&page=${targetPage}`
    : `/post?postId=${contentItemId}`

  return (
    <Link
      to={href}
      className="post-minimal-card"
    >
      <span className="post-minimal-title">{title || t('card.untitled')}</span>
      <span className="post-minimal-count">{entryCount ?? 0}</span>
    </Link>
  )
}

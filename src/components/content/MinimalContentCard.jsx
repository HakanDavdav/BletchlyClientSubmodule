import { Link } from 'react-router-dom'
import { FileText, MessageSquare } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import InlineCardShell from '../common/InlineCardShell'
import ActorAvatar from '../actor/ActorAvatar'
import TwemojiText from '../common/TwemojiText'
import { mentionsToPlainText } from './mention/mentionUtils'
import { getShortTimeAgo } from '../../utils/formatTime'

export default function MinimalContentCard({
  content,
  post,
  entry,
  variant = 'inline',
  clickable = true,
  linkTarget,
  fallbackLabel,
}) {
  const { t } = useTranslation()
  const item = post || entry || content
  const isPost = Boolean(
    post ||
      item?.isPost === true ||
      (item?.isPost !== false && item?.title && item?.contentPreview == null)
  )
  const id = item?.contentItemId || null
  if (item?.isBlocked) return null

  const isDeleted = !item || Boolean(item.isDeleted) || !id

  const resolvedPreview =
    !isPost && item?.contentPreview
      ? item.mentions?.length
        ? mentionsToPlainText(item.contentPreview, item.mentions, t('mention.deleted'))
        : item.contentPreview
      : null

  const rawLabel = isDeleted
    ? fallbackLabel || t('mention.deleted')
    : isPost
      ? item.title || `#${id.slice(0, 8)}`
      : resolvedPreview || item.title || `#${id.slice(0, 8)}`

  const label = rawLabel || t('card.untitled')
  const to = clickable && !isDeleted && id ? (isPost ? `/post?postId=${id}` : `/entry?contentItemId=${id}`) : null

  if (variant === 'inline') {
    if (isDeleted) {
      return (
        <span className="content-chip content-chip--inline content-chip--deleted" title={t('mention.deleted')}>
          {isPost ? (
            <FileText size={13} className="content-chip-icon" aria-hidden="true" />
          ) : (
            <MessageSquare size={13} className="content-chip-icon" aria-hidden="true" />
          )}
          <span className="content-chip-name">{label}</span>
        </span>
      )
    }

    return (
      <InlineCardShell
        to={to}
        target={linkTarget}
        className="content-chip content-chip--inline"
        title={label}
      >
        {isPost ? (
          <FileText size={13} className="content-chip-icon" aria-hidden="true" />
        ) : (
          <MessageSquare size={13} className="content-chip-icon" aria-hidden="true" />
        )}
        <span className="content-chip-name">
          <TwemojiText text={label} />
        </span>
      </InlineCardShell>
    )
  }

  const author = item?.actor || null
  const createdAt = item?.createdAt
  const cardBody = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
        {author ? (
          <ActorAvatar actor={author} size={24} clickable={false} />
        ) : isPost ? (
          <FileText size={16} className="content-chip-icon" aria-hidden="true" />
        ) : (
          <MessageSquare size={16} className="content-chip-icon" aria-hidden="true" />
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <TwemojiText text={label} />
          </div>
          {(author?.profileName || (!isPost && item?.title)) && (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {[author?.profileName, !isPost && item?.title ? item.title : null].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      </div>
      {createdAt && (
        <span style={{ fontSize: 12, color: 'var(--color-text-faint)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          {getShortTimeAgo(createdAt)}
        </span>
      )}
    </div>
  )

  if (to) {
    return (
      <Link to={to} target={linkTarget} style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
        {cardBody}
      </Link>
    )
  }

  return cardBody
}

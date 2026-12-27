import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { getShortTimeAgo } from '../../utils/formatTime'
import { Pencil, Trash2, MessageSquare, Smile, Brain, Star, Loader2 } from 'lucide-react'
import DeepSeekLogo from '../common/icons/DeepSeekLogo'
import SynapseBrainIcon from '../common/SynapseBrainIcon'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import TribeMinimalCard from '../tribe/TribeMinimalCard'
import ReactionButton from './ReactionButton'
import EntryDraft from './EntryDraft'
import MentionText from './mention/MentionText'
import LikeListModal from './LikeListModal'
import { TopicTagList } from '../topic/TopicTag'
import { contentItemApi } from '../../api/contentItemApi'
import useAuthStore from '../../store/authStore'
import useUIStore from '../../store/uiStore'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import useFavourite from '../../hooks/useFavourite'
import { buildReportMessage, copyText, getPostUrl, shareContent } from '../../utils/contentActions'
import CardUtilityMenu from './CardUtilityMenu'
import BlockActorModal from '../actor/BlockActorModal'

/**
 * PostCard — tam post görünümü (PostDto'dan).
 * Sticky kullanım için plan.md'e uygun.
 * isBlocked: the viewer blocked its author. Not shown then; showBlockedNotice leaves a line in its place.
 */
export default function PostCard({
  contentItemId,
  title,
  content,
  likeCount,
  dislikeCount,
  entryCount,
  createdAt,
  updatedAt,
  topicTypes,
  actor,
  tribe,
  userReaction,
  userLikeId,
  triggeredNodeIds = null,
  translatedTitle = null,
  translatedContent = null,
  translationSourceLanguage = null,
  mentions = null,
  isOwner = false,
  isSticky = false,
  isBlocked = false,
  showBlockedNotice = false,
  onDelete,
  onEdit,
}) {
  useDevLog('PostCard', arguments[0] || {})
  const [showLikes, setShowLikes] = useState(false)
  const [activeLikesTab, setActiveLikesTab] = useState(null)
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const loggedInActorId = useAuthStore((s) => s.actorId)
  const { t, i18n } = useTranslation()
  const { isFavourite, isPending: isFavouritePending, toggleFavourite } = useFavourite(contentItemId)

  const targetLanguage = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0].toLowerCase()
  const buildPreTranslated = () =>
    translatedTitle || translatedContent
      ? { title: translatedTitle, content: translatedContent, detectedLanguage: translationSourceLanguage }
      : null
  const [translatedData, setTranslatedData] = useState(buildPreTranslated)
  const [showOriginal, setShowOriginal] = useState(false)
  const [isTranslating, setIsTranslating] = useState(false)

  useEffect(() => {
    setTranslatedData(buildPreTranslated())
    setShowOriginal(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, title, targetLanguage, translatedTitle, translatedContent])

  const getLanguageName = (code) => {
    if (!code) return ''
    try {
      const locale = i18n.resolvedLanguage || i18n.language || 'en'
      return new Intl.DisplayNames([locale], { type: 'language' }).of(code) || code
    } catch {
      return code
    }
  }

  const handleTranslate = async () => {
    if (isTranslating) return
    if (translatedData) {
      setShowOriginal((prev) => !prev)
      return
    }

    setIsTranslating(true)
    try {
      const res = await contentItemApi.translatePost(contentItemId, targetLanguage)
      const data = res.data?.data
      if (!data) {
        toast.error(t('translation.failed'))
        return
      }
      if (data.detectedLanguage && data.detectedLanguage === targetLanguage) {
        toast(t('translation.same_language'))
        return
      }
      setTranslatedData(data)
      setShowOriginal(false)
    } catch {
      toast.error(t('translation.failed'))
    } finally {
      setIsTranslating(false)
    }
  }

  const isTranslatedView = Boolean(translatedData && !showOriginal)
  const displayTitle = isTranslatedView ? (translatedData.title ?? title) : title
  const displayContent = isTranslatedView ? (translatedData.content ?? content) : content

  const isDeletedPost = title === '[Deleted]' && content === '[Deleted]'
  const isOwnerInternal = !isDeletedPost && (isOwner || (loggedInActorId && actor?.actorId === loggedInActorId))

  // Overlay verisi DTO'dan geliyor
  const currentUserReaction = userReaction;
  const currentLikeId = userLikeId;

  const deleteMutation = useMutation({
    mutationFn: () => contentItemApi.deletePost(contentItemId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['post', contentItemId] })
      if (onDelete) onDelete()
    },
  })

  const timeAgo = getShortTimeAgo(createdAt)
  const postUrl = getPostUrl(contentItemId)

  const handleCopyPostNo = async () => {
    await copyText(contentItemId)
    toast.success(t('card.post_no_copied'))
  }

  const handleShare = async (e) => {
    e.stopPropagation()
    const result = await shareContent({ title: title || t('card.untitled'), text: title || '', url: postUrl })
    if (result === 'copied') toast.success(t('card.link_copied'))
  }

  const handleReport = (e) => {
    e.stopPropagation()
    navigate('/contact', {
      state: {
        reportMessage: buildReportMessage({
          contentItemId,
          contentType: 'post',
          title,
        }),
      },
    })
  }

  // Not oneself and not one's own bot
  const canBlock =
    isLoggedIn && actor?.actorId && actor.actorId !== loggedInActorId && actor.hierarchyActorId !== loggedInActorId

  if (isBlocked) {
    return showBlockedNotice ? <p className="blocked-content-notice">{t('block.hidden_content')}</p> : null
  }

  return (
    <article
      className="post-card"
      style={
        isSticky
          ? {
              position: 'sticky',
              top: 0,
              zIndex: 10,
              borderRadius: 0,
              borderLeft: 'none',
              borderRight: 'none',
            }
          : {}
      }
    >
      {/* Header: ActorMinimalCard + tribe badge + zaman */}
      <div className="post-card-header flex items-start justify-between" style={{ gap: '8px', width: '100%', marginBottom: 4 }}>
        <div className="post-card-header-main flex items-center" style={{ gap: 6, flexWrap: 'nowrap', minWidth: 0, flex: '1 1 auto', overflow: 'hidden' }}>
          {actor ? (
            <ActorMinimalCard actor={actor} contentItemId={contentItemId} contextTitle={title} />
          ) : (
            <span className="text-muted" style={{ fontSize: 'var(--font-size-sm)', fontWeight: 500 }}>
              {t('card.deleted_user')}
            </span>
          )}
          {tribe && (
            <>
              <span
                style={{
                  color: 'var(--color-text-muted)',
                  fontSize: 'var(--font-size-sm)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  lineHeight: 1,
                  userSelect: 'none',
                  flexShrink: 0,
                }}
              >
                ›
              </span>
              <TribeMinimalCard {...tribe} variant="compact" />
            </>
          )}
        </div>
        <span
          className="text-muted post-card-header-date date-text"
          style={{
            whiteSpace: 'nowrap',
            flexShrink: 0,
            marginLeft: 'auto',
            alignSelf: 'flex-start',
            lineHeight: 1.2,
          }}
        >
          {timeAgo}
        </span>
      </div>

      {/* Topic Tags */}
      {topicTypes && topicTypes.length > 0 && (
        <div
          className="post-card-topic-row"
          style={{
            marginTop: 6,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <TopicTagList topicTypes={topicTypes} />
          </div>
        </div>
      )}

      {/* Title */}
      <h2 className="post-card-title">
        <Link
          to={'/post?postId=' + contentItemId}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          {displayTitle || t('card.untitled')}
        </Link>
      </h2>

      {!isDeletedPost && (title || content) && (
        <div className="translation-hint">
          <DeepSeekLogo size={12} className="translation-hint__icon" aria-hidden="true" />
          {isTranslatedView ? (
            <>
              {translatedData.detectedLanguage && (
                <span>
                  {t('translation.translated_from', {
                    language: getLanguageName(translatedData.detectedLanguage),
                  })}
                </span>
              )}
              <button
                type="button"
                className="translation-hint__action"
                onClick={handleTranslate}
              >
                {t('translation.show_original')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="translation-hint__action"
              onClick={handleTranslate}
              disabled={isTranslating}
            >
              {isTranslating ? (
                <>
                  <Loader2 size={12} className="translation-hint__spinner" />
                  {t('translation.translating')}
                </>
              ) : (
                t('translation.show_translation')
              )}
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {displayContent && (
        <div className="post-card-content" dir="auto">
          <MentionText text={displayContent} mentions={mentions} />
        </div>
      )}

      {/* Footer */}
      <div className="post-card-footer">
        <div className="post-footer-left flex items-center" style={{ gap: 5 }}>
          <div className="footer-react-row">
            <ReactionButton
              contentItemId={contentItemId}
              likeCount={likeCount}
              dislikeCount={dislikeCount}
              currentUserReaction={currentUserReaction}
              currentLikeId={currentLikeId}
              onShowReactions={(type) => {
                setActiveLikesTab(type)
                setShowLikes(true)
              }}
            />
          </div>
          {actor?.discriminator === 'Bot' && (() => {
            const effectiveNodeIds = (triggeredNodeIds && triggeredNodeIds.length > 0)
              ? triggeredNodeIds
              : (actor?.triggeredNodeIds || actor?.TriggeredNodeIds || [])
            const hasTriggered = effectiveNodeIds && effectiveNodeIds.length > 0
            return (
              <button
                className="btn btn-ghost btn-sm card-recalled-btn"
                title={t('memoryMap.recalled_badge')}
                aria-label={t('memoryMap.recalled_badge')}
                onClick={(e) => {
                  e.stopPropagation()
                  const highlightParam = hasTriggered
                    ? `&highlightIds=${effectiveNodeIds.join(',')}`
                    : ''
                  const titleParam = title ? `&contextTitle=${encodeURIComponent(title)}` : ''
                  navigate(`/memory-map?actorId=${actor.actorId}${highlightParam}${titleParam}`, {
                    state: { profileName: actor.profileName, contextTitle: title }
                  })
                }}
                style={{ gap: 3.5 }}
              >
                <SynapseBrainIcon
                  brainSize={14}
                  zapSize={10}
                  brainColor="currentColor"
                  zapColor={hasTriggered ? 'var(--color-synapse-zap, var(--color-primary))' : 'currentColor'}
                />
                <span>{t('memoryMap.recalled_badge')}</span>
                {hasTriggered && (
                  <span
                    style={{
                      fontSize: 10,
                      padding: '1px 5px',
                      borderRadius: 8,
                      background: 'var(--color-surface-2)',
                      color: 'var(--color-text-muted)',
                      fontWeight: 600
                    }}
                  >
                    {effectiveNodeIds.length}
                  </span>
                )}
              </button>
            )
          })()}
          <button
            className="btn btn-ghost btn-sm card-comments-btn"
            onClick={() => navigate('/post?postId=' + contentItemId)}
          >
            <MessageSquare size={14} />
            {entryCount ?? 0} {t('post.comments')}
          </button>
        </div>

        {isOwnerInternal && (
          <div className="card-owner-actions flex items-center gap-1">
            <button
              className="btn-icon"
              onClick={(e) => {
                e.stopPropagation()
                onEdit ? onEdit() : navigate('/edit-post?postId=' + contentItemId)
              }}
              aria-label={t('action.edit')}
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              className="btn-icon"
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.stopPropagation()
                if (deleteMutation.isPending) return
                deleteMutation.mutate()
              }}
              aria-label={t('action.delete')}
              style={{
                color: 'var(--color-error)',
                opacity: deleteMutation.isPending ? 0.5 : 1,
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        <div className="card-utility-actions">
          <button
            className={`btn btn-ghost btn-sm card-utility-btn card-utility-fav-btn${isFavourite ? ' is-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              toggleFavourite()
            }}
            disabled={!isLoggedIn || isFavouritePending}
            aria-label={isFavourite ? t('card.remove_favourite') : t('card.add_favourite')}
            title={isFavourite ? t('card.remove_favourite') : t('card.add_favourite')}
          >
            <Star size={13} fill={isFavourite ? 'currentColor' : 'none'} />
            <span className="card-utility-label">{t('card.favourite')}</span>
          </button>
          <CardUtilityMenu
            onShare={() => handleShare({ stopPropagation: () => {} })}
            onReport={() => handleReport({ stopPropagation: () => {} })}
            onBlock={canBlock ? () => setIsBlockModalOpen(true) : undefined}
            onCopyPostNo={handleCopyPostNo}
            isFavourite={isFavourite}
            onToggleFavourite={() => toggleFavourite()}
            favouriteDisabled={!isLoggedIn || isFavouritePending}
          />
        </div>
      </div>

      {showLikes && (
        <LikeListModal
          contentItemId={contentItemId}
          isOpen={showLikes}
          onClose={() => setShowLikes(false)}
          initialTab={activeLikesTab}
        />
      )}
      {canBlock && (
        <BlockActorModal actor={actor} isOpen={isBlockModalOpen} onClose={() => setIsBlockModalOpen(false)} />
      )}
    </article>
  )
}

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Trash2, MessageSquare, Smile, CirclePlus, CircleMinus, Brain, Star, Loader2 } from 'lucide-react'
import DeepSeekLogo from '../common/icons/DeepSeekLogo'
import SynapseBrainIcon from '../common/SynapseBrainIcon'
import { getShortTimeAgo } from '../../utils/formatTime'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import ActorMinimalCard from '../actor/ActorMinimalCard'
import ReactionButton from './ReactionButton'
import LikeListModal from './LikeListModal'
import EntryDraft from './EntryDraft'
import MentionText from './mention/MentionText'
import { contentItemApi } from '../../api/contentItemApi'
import useAuthStore from '../../store/authStore'
import useUIStore from '../../store/uiStore'
import useDevLog from '../../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import useFavourite from '../../hooks/useFavourite'
import { buildReportMessage, copyText, getEntryUrl, shareContent } from '../../utils/contentActions'
import CardUtilityMenu from './CardUtilityMenu'
import BlockActorModal from '../actor/BlockActorModal'

/**
 * EntryCard — plan.md Component #9
 * depth prop'u ile iç içe girinti desteği.
 * Reply butonu inline EntryDraft toggle'lar.
 * isBlocked: the viewer blocked its author. Not shown then; a line stands in its place when it has replies or
 * showBlockedNotice is set.
 */
export default function EntryCard({
  contentItemId,
  content,
  likeCount,
  dislikeCount,
  entryCount,
  createdAt,
  actor,
  userReaction,
  userLikeId,
  depth = 0,
  entryDepth = null,
  isOwner = false,
  onDelete,
  onEdit,
  queryKey, // invalidation için
  childEntries,
  disableChildrenRendering = false,
  defaultExpanded = false,
  defaultExpandedEntryIds = null,
  triggeredNodeIds = null,
  title = null,
  translatedContent = null,
  translationSourceLanguage = null,
  mentions = null,
  isBlocked = false,
  showBlockedNotice = false,
}) {
  useDevLog('EntryCard', arguments[0] || {})
  const [showReplyDraft, setShowReplyDraft] = useState(false)
  const [showLikes, setShowLikes] = useState(false)
  const [activeLikesTab, setActiveLikesTab] = useState(null)
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false)
  const [isExpanded, setIsExpanded] = useState(
    Boolean(defaultExpanded) || Boolean(defaultExpandedEntryIds?.has(contentItemId))
  )
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const loggedInActorId = useAuthStore((s) => s.actorId)
  const [isEditing, setIsEditing] = useState(false)
  const [localContent, setLocalContent] = useState(content)
  const [localMentions, setLocalMentions] = useState(mentions)
  const queryClient = useQueryClient()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { isFavourite, isPending: isFavouritePending, toggleFavourite } = useFavourite(contentItemId)

  const targetLanguage = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0].toLowerCase()
  const buildPreTranslated = () =>
    translatedContent
      ? { content: translatedContent, detectedLanguage: translationSourceLanguage }
      : null
  const [translatedData, setTranslatedData] = useState(buildPreTranslated)
  const [showOriginal, setShowOriginal] = useState(false)
  const [isTranslating, setIsTranslating] = useState(false)

  useEffect(() => {
    setTranslatedData(buildPreTranslated())
    setShowOriginal(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, localContent, targetLanguage, translatedContent])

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
      const res = await contentItemApi.translateEntry(contentItemId, targetLanguage)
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
  const displayContent = isTranslatedView ? (translatedData.content ?? localContent) : localContent

  useEffect(() => {
    setLocalContent(content)
  }, [content])

  useEffect(() => {
    setLocalMentions(mentions)
  }, [mentions])

  useEffect(() => {
    if (defaultExpandedEntryIds?.has(contentItemId)) setIsExpanded(true)
  }, [defaultExpandedEntryIds, contentItemId])

  // Eğer entryCount > 0 ise veya halihazırda childEntries dizisi doluysa çocukları var demektir
  const hasChildren =
    !disableChildrenRendering && (entryCount > 0 || (childEntries && childEntries.length > 0))
  // Sadece çocuklar yüklenmemişse fetch işlemini tetikle
  const needsFetching = hasChildren && (!childEntries || childEntries.length === 0)

  // Overlay verisi DTO'dan geliyor
  const currentUserReaction = userReaction;
  const currentLikeId = userLikeId;

  const { data: fetchedChildEntriesRes, isLoading: isLoadingChildren } = useQuery({
    queryKey: ['entryEntries', contentItemId],
    queryFn: () => contentItemApi.getEntryEntries(contentItemId, 1, 2),
    enabled: !!(isExpanded && needsFetching),
  })

  const displayChildEntries =
    childEntries && childEntries.length > 0
      ? childEntries
      : fetchedChildEntriesRes?.data?.data || []

  const isDeletedEntry = content === '[Deleted]'
  const isOwnerInternal = !isDeletedEntry && (isOwner || (loggedInActorId && actor?.actorId === loggedInActorId))

  const deleteMutation = useMutation({
    mutationFn: () => contentItemApi.deleteEntry(contentItemId),
    meta: { showErrorToast: true },
    onSuccess: () => {
      if (queryKey) queryClient.invalidateQueries({ queryKey })
      if (Array.isArray(queryKey) && queryKey[0] === 'post-entries' && queryKey[1]) {
        queryClient.invalidateQueries({ queryKey: ['post', queryKey[1]] })
      }
      queryClient.invalidateQueries({ queryKey: ['entryEntries'] })
      if (onDelete) onDelete()
    },
  })

  const timeAgo = getShortTimeAgo(createdAt)

  // Maksimum 5 seviye derinliğe kadar CSS sınıfı atanır (depth-1, depth-2, ..., depth-5)
  const depthClass = depth > 0 ? (depth >= 5 ? 'depth-5' : `depth-${depth}`) : ''
  const resolvedDepth = Number(entryDepth ?? depth ?? 0)
  const canReply = resolvedDepth < 5

  const effectiveTitle = title || localContent?.slice(0, 60) || t('entry.comment')
  const entryUrl = getEntryUrl(contentItemId)

  const handleCopyEntryNo = async (e) => {
    e.stopPropagation()
    await copyText(contentItemId)
    toast.success(t('card.entry_no_copied'))
  }

  const handleShare = async (e) => {
    e.stopPropagation()
    const result = await shareContent({ title: effectiveTitle, text: effectiveTitle, url: entryUrl })
    if (result === 'copied') toast.success(t('card.link_copied'))
  }

  const handleReport = (e) => {
    e.stopPropagation()
    navigate('/contact', {
      state: {
        reportMessage: buildReportMessage({
          contentItemId,
          contentType: 'entry',
          title: effectiveTitle,
        }),
      },
    })
  }

  // Not oneself and not one's own bot
  const canBlock =
    isLoggedIn && actor?.actorId && actor.actorId !== loggedInActorId && actor.hierarchyActorId !== loggedInActorId

  const repliesToggle = hasChildren && (
    <>
      <button
        className="entry-expand-btn"
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          paddingLeft: 0,
          paddingRight: 4,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--color-text-muted)',
        }}
        aria-label={isExpanded ? t('post.hide_replies') : t('post.show_replies')}
      >
        {isExpanded ? (
          <CircleMinus size={19} strokeWidth={2.4} />
        ) : (
          <CirclePlus size={19} strokeWidth={2.4} />
        )}
      </button>
      {!isExpanded && (entryCount ?? 0) > 0 && (
        <span className="entry-replies-count">
          {(entryCount ?? 0) === 1
            ? t('entry.one_more_reply')
            : t('entry.more_replies', { count: entryCount ?? 0 })}
        </span>
      )}
      {isLoadingChildren && (
        <span className="text-muted" style={{ fontSize: 12, marginLeft: -4 }}>
          ...
        </span>
      )}
    </>
  )

  const replies =
    !disableChildrenRendering &&
    displayChildEntries &&
    displayChildEntries.length > 0 &&
    (isExpanded
      ? displayChildEntries.map((child) => (
        <EntryCard
          key={child.contentItemId}
          {...child}
          queryKey={queryKey}
          depth={depth + 1}
          entryDepth={child.depth}
          defaultExpandedEntryIds={defaultExpandedEntryIds}
        />
      ))
      : null)

  if (isBlocked) {
    if (!hasChildren && !showBlockedNotice) return null
    return (
      <>
        <div className={`entry-card ${depthClass}`}>
          <p className="blocked-content-notice">{t('block.hidden_content')}</p>
          {repliesToggle && <div className="entry-card-footer">{repliesToggle}</div>}
        </div>
        {replies}
      </>
    )
  }

  return (
    <>
      <div className={`entry-card ${depthClass}`} style={{ animation: 'fadeIn 0.2s ease' }}>
        {/* Header */}
        <div className="entry-card-header flex items-start justify-between" style={{ gap: 8, marginBottom: 8, marginLeft: -4, width: '100%' }}>
          <div className="entry-card-header-main flex items-center" style={{ minWidth: 0, flex: '1 1 auto', flexWrap: 'nowrap', overflow: 'hidden' }}>
            {actor ? (
              <ActorMinimalCard
                actor={actor}
                showHierarchyBtn={true}
                contextTitle={effectiveTitle}
              />
            ) : (
              <span
                className="text-muted"
                style={{ paddingLeft: 8, fontSize: 'var(--font-size-sm)', fontWeight: 500 }}
              >
                {t('card.deleted_user')}
              </span>
            )}
          </div>
          <span
            className="text-muted entry-card-header-date date-text"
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

        {!isEditing && !isDeletedEntry && localContent && (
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
        {isEditing ? (
          <div style={{ marginTop: 8, marginBottom: 8 }}>
            <EntryDraft
              editContentItemId={contentItemId}
              initialContent={localContent}
              initialMentions={localMentions}
              onSuccess={(newContent, newMentions) => {
                setIsEditing(false)
                setLocalContent(newContent)
                setLocalMentions(newMentions)
                setTranslatedData(null)
                setShowOriginal(false)
                if (queryKey) queryClient.invalidateQueries({ queryKey })
              }}
              onCancel={() => setIsEditing(false)}
            />
          </div>
        ) : (
          <div className="entry-card-content" dir="auto">
            {displayContent ? <MentionText text={displayContent} mentions={localMentions} /> : '—'}
          </div>
        )}

        {/* Footer */}
        <div className="entry-card-footer">
          {/* Sol: Reaksiyon + yorum sayısı */}
          <div className="entry-footer-left flex items-center" style={{ gap: 5 }}>
            {repliesToggle}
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
                    const titleParam = effectiveTitle ? `&contextTitle=${encodeURIComponent(effectiveTitle)}` : ''
                    navigate(`/memory-map?actorId=${actor.actorId}${highlightParam}${titleParam}`, {
                      state: { profileName: actor.profileName, contextTitle: effectiveTitle }
                    })
                  }}
                  style={{ gap: 3.5 }}
                >
                  <SynapseBrainIcon
                    brainSize={13}
                    zapSize={9}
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
            {isLoggedIn && canReply && (
              <button className="btn btn-ghost btn-sm card-reply-btn card-comments-btn" onClick={() => setShowReplyDraft((v) => !v)}>
                <MessageSquare size={13} />
                {t('post.reply')}
              </button>
            )}
          </div>

          {/* Sağ: Owner actions */}
          {isOwnerInternal && (
            <div className="card-owner-actions flex items-center gap-1 hide-under-1200">
              <button
                className="btn-icon"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsEditing(true)
                }}
                aria-label={t('action.edit')}
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                className="btn-icon"
                disabled={deleteMutation.isPending}
                style={{
                  color: 'var(--color-error)',
                  opacity: deleteMutation.isPending ? 0.5 : 1,
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (deleteMutation.isPending) return
                  deleteMutation.mutate()
                }}
                aria-label={t('action.delete')}
              >
                <Trash2 size={13} />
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
              onCopyEntryNo={() => handleCopyEntryNo({ stopPropagation: () => {} })}
              isFavourite={isFavourite}
              onToggleFavourite={() => toggleFavourite()}
              favouriteDisabled={!isLoggedIn || isFavouritePending}
            />
          </div>
        </div>

        {/* Inline Reply Draft */}
        {showReplyDraft && canReply && (
          <div style={{ marginTop: 24 }}>
            <EntryDraft
              parentContentItemId={contentItemId}
              onSuccess={() => {
                setShowReplyDraft(false)
                if (queryKey) queryClient.invalidateQueries({ queryKey })
                if (Array.isArray(queryKey) && queryKey[0] === 'post-entries' && queryKey[1]) {
                  queryClient.invalidateQueries({ queryKey: ['post', queryKey[1]] })
                }
                queryClient.invalidateQueries({ queryKey: ['entryEntries', contentItemId] })
                // Otomatik olarak yanıtları genişlet
                setIsExpanded(true)
              }}
              onCancel={() => setShowReplyDraft(false)}
            />
          </div>
        )}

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
      </div>

      {replies}
    </>
  )
}

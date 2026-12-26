import { Fragment, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { contentItemApi } from '../api/contentItemApi'
import { searchApi, parseCacheResponse } from '../api/searchApi'
import PostCard from '../components/content/PostCard'
import EntryCard from '../components/content/EntryCard'
import ContextualEntryThread from '../components/content/ContextualEntryThread'
import EntryDraft from '../components/content/EntryDraft'
import BackButton from '../components/common/BackButton'
import PaginationSelect, { PaginationTotal } from '../components/common/PaginationSelect'
import useAuthStore from '../store/authStore'
import useThemeStore from '../store/themeStore'
import useDevLog from '../utils/useDevLog'
import { useTranslation } from 'react-i18next'
import { getQueryErrorMessage } from '../utils/errorHelper'
import useDocumentTitle from '../hooks/useDocumentTitle'
import AdSenseSlot from '../components/common/AdSenseSlot'
import { ADSENSE_SLOTS, POST_ENTRIES_AD_MIN_FOR_ONE, POST_ENTRIES_AD_MIN_FOR_TWO } from '../config/ads'

export default function PostDetailPage() {
  const [searchParams] = useSearchParams()
  const propPostId = searchParams.get('postId')
  useDevLog('PostDetailPage', arguments[0] || {})
  const navigate = useNavigate()
  const { isLoggedIn } = useAuthStore()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const isDarkMode = useThemeStore((s) => s.isDarkMode)
  // Mod değişince key değiştiği için reklam yeni birimle yeniden yüklenir
  const inArticleAdSlot = ADSENSE_SLOTS.postEntriesInArticle[isDarkMode ? 'dark' : 'light']

  // Eğer prop olarak postId gelmediyse (initial view), en trend postu getir
  const { data: trendingData, isLoading: isTrendingLoading } = useQuery({
    queryKey: ['feed', 'trending'],
    queryFn: () => searchApi.getTrendingPosts().then(parseCacheResponse),
    enabled: !propPostId,
  })

  const postId = propPostId || (trendingData && trendingData.find((p) => !p.isBlocked)?.contentItemId)

  const { data: postData, isLoading: isPostLoading, isError: isPostError, error: postError } = useQuery({
    queryKey: ['post', postId],
    queryFn: () => contentItemApi.getPost(postId).then((r) => r.data?.data ?? null),
    enabled: !!postId,
  })

  useDocumentTitle(postData?.title)

  const rawPageParam = searchParams.get('page')
  const parsePageParam = (val) => {
    const parsed = parseInt(val, 10)
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1
  }
  const [page, setPage] = useState(() => parsePageParam(rawPageParam))

  useEffect(() => {
    setPage(parsePageParam(rawPageParam))
  }, [postId, rawPageParam])

  // Backend'de LoadPostEntryModules sayfa başına sabit 16 ana entry getirir.
  const inferredPerPage = 16

  const {
    data: entriesData,
    isLoading: isEntriesLoading,
    isFetching: isEntriesFetching,
  } = useQuery({
    queryKey: ['post-entries', postId, page],
    queryFn: () =>
      contentItemApi.getPostEntries(postId, page).then((r) => r.data?.data || []),
    enabled: !!postId && !!postData,
  })

  const totalPages = Math.max(
    1,
    Math.ceil((postData?.rootEntryCount || 0) / inferredPerPage)
  )

  useEffect(() => {
    if (postData && page > totalPages) {
      setPage(totalPages)
    }
  }, [postData, page, totalPages])

  const defaultExpandedEntryIds = useMemo(() => {
    const withReplies = (Array.isArray(entriesData) ? entriesData : []).filter(
      (entry) => (entry.entryCount || 0) > 0 || (entry.childEntries?.length || 0) > 0
    )
    if (withReplies.length === 0) return new Set()

    const reactionCount = (entry) =>
      (entry.likeCount || 0) + (entry.dislikeCount || 0)

    const replyLeaderIds = [...withReplies]
      .sort((a, b) => (b.entryCount || 0) - (a.entryCount || 0))
      .slice(0, 2)
      .map((entry) => entry.contentItemId)

    const reactionLeaderIds = [...withReplies]
      .sort((a, b) => reactionCount(b) - reactionCount(a))
      .slice(0, 2)
      .map((entry) => entry.contentItemId)

    return new Set([...replyLeaderIds, ...reactionLeaderIds].filter(Boolean))
  }, [entriesData])

  if (isPostLoading || isEntriesLoading || isTrendingLoading) {
    return (
      <div className="flex justify-center" style={{ padding: 40 }}>
        <div className="spinner spinner-lg" />
      </div>
    )
  }

  if (isPostError || !postData) {
    return (
      <div className="empty-state">
        {getQueryErrorMessage(postError, t, true)}
        <br />
        <button
          className="btn btn-ghost"
          onClick={() => navigate(-1)}
          style={{ marginTop: 16 }}
        >
          {t('common.go_back')}
        </button>
      </div>
    )
  }

  const paginationControls = postData.rootEntryCount > inferredPerPage ? (
    <div className="pagination-controls" style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
      <button
        className="btn btn-outline btn-sm pagination-arrow"
        disabled={page === 1 || isEntriesFetching}
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        aria-label={t('common.previous')}
        title={t('common.previous')}
      >
        <ChevronLeft size={14} />
      </button>
      <span
        className="pagination-page-info"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          fontSize: 13,
          fontWeight: 500,
          color: 'var(--color-text-secondary)',
        }}
      >
        <PaginationSelect
          page={page}
          totalPages={totalPages}
          onChange={setPage}
        />
        / <PaginationTotal totalPages={totalPages} onChange={setPage} />
      </span>
      <button
        className="btn btn-outline btn-sm pagination-arrow"
        disabled={page >= totalPages || isEntriesFetching}
        onClick={() => setPage((p) => p + 1)}
        aria-label={t('common.next')}
        title={t('common.next')}
      >
        <ChevronRight size={14} />
      </button>
    </div>
  ) : null

  return (
    <div className="flex-col gap-4">
      {/* Top Navigation */}
      {window.history.length > 1 && (
        <div className="flex items-center gap-3 px-2" style={{ marginBottom: 8 }}>
          <BackButton style={{ marginBottom: 0 }} />
        </div>
      )}

      {/* Main Post */}
      <PostCard {...postData} isSticky={false} showBlockedNotice />

      {/* Ana Posta Doğrudan Cevap Yazma Kutusu */}
      <div style={{ marginTop: 16 }}>
        {postData.isBlocked ? null : isLoggedIn ? (
          <EntryDraft
            parentContentItemId={postId}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['post-entries', postId] })
              queryClient.invalidateQueries({ queryKey: ['post', postId] })
              setPage(1) // Reset to first page to see the new entry
            }}
          />
        ) : (
          <div className="card-surface" style={{ textAlign: 'center', padding: '24px 16px' }}>
            <p style={{ color: 'var(--color-text-muted)', marginBottom: 12 }}>
              {t('post.login_to_reply')}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button className="btn btn-outline btn-sm" onClick={() => navigate('/login')}>{t('common.login')}</button>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/register')}>{t('common.register')}</button>
            </div>
          </div>
        )}
      </div>

      {/* Entries List */}
      <div className="flex-col gap-4" style={{ marginTop: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingBottom: 8,
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <h3 className="section-divider-title" style={{ margin: 0 }}>
            {t('post.comments')} ({postData.entryCount ?? 0})
          </h3>
          {paginationControls}
        </div>

        {!entriesData || entriesData.length === 0 ? (
          <p className="empty-state" style={{ paddingTop: 40 }}>
            {t('post.be_first_to_comment')}
          </p>
        ) : (
          entriesData.map((entry, index) => {
            // Sayfadaki entry sayısına göre 0/1/2 in-article reklam; reklam, sırası adPositions'ta
            // olan entry'den sonra gelir (son entry'den sonra asla)
            const count = entriesData.length
            // Uzun sayfada ikinci reklam her zaman değil: ihtimal entry sayısıyla artar
            // (10 entry → %25, 16 entry (dolu sayfa) → %75). Zar sayfa kimliğinden (postId + page)
            // türetilir; aynı sayfa her açılışta aynı sonucu verir.
            const pageSeed = [...`${postId}:${page}`].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
            const secondAdChance = 0.25 + (0.5 * (count - POST_ENTRIES_AD_MIN_FOR_TWO)) / (16 - POST_ENTRIES_AD_MIN_FOR_TWO)
            const hasSecondAd = count >= POST_ENTRIES_AD_MIN_FOR_TWO && (pageSeed % 1000) / 1000 < secondAdChance
            const adPositions =
              hasSecondAd
                ? [Math.round(count / 3), Math.round((2 * count) / 3)]
                : count >= POST_ENTRIES_AD_MIN_FOR_ONE
                  ? [Math.floor(count / 2)]
                  : []
            const showAd = adPositions.includes(index + 1)
            return (
              <Fragment key={entry.contentItemId}>
                <ContextualEntryThread
                  entryDto={entry}
                  readMode="parentToChild"
                  hideRootPost={true}
                  queryKey={['post-entries', postId, page]}
                  defaultExpandedEntryIds={defaultExpandedEntryIds}
                />
                {showAd && (
                  <AdSenseSlot
                    key={inArticleAdSlot}
                    slot={inArticleAdSlot}
                    layout="in-article"
                    minHeight={200}
                    className="card mobile-band"
                  />
                )}
              </Fragment>
            )
          })
        )}

        {paginationControls && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid var(--color-border)',
            }}
          >
            {paginationControls}
          </div>
        )}
      </div>
    </div>
  )
}

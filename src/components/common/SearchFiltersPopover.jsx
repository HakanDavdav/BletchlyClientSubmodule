import { useEffect, useRef } from 'react'
import { Filter, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DropdownPanel } from './Dropdown'

export default function SearchFiltersPopover({
  mode,
  orderType,
  startDate,
  endDate,
  isOpen,
  onOpenChange,
  onOrderTypeChange,
  onStartDateChange,
  onEndDateChange,
  onClearAll,
  onSubmit,
  triggerClassName = '',
}) {
  const { t } = useTranslation()
  const wrapRef = useRef(null)
  const isDisabled = mode === 'general'
  const hasActiveFilters = Boolean((orderType && orderType !== 'None') || startDate || endDate)

  useEffect(() => {
    if (!isOpen) return undefined
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        onOpenChange(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onOpenChange])

  useEffect(() => {
    if (isDisabled && isOpen) {
      onOpenChange(false)
    }
  }, [isDisabled, isOpen, onOpenChange])

  return (
    <div className="search-filter-trigger-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-outline btn-sm btn-icon search-filter-trigger-btn${hasActiveFilters ? ' is-active' : ''}${triggerClassName ? ` ${triggerClassName}` : ''}`}
        disabled={isDisabled}
        onClick={() => onOpenChange(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={
          isDisabled ? t('topbar.general_search_no_filter') : t('topbar.search_filters')
        }
        title={isDisabled ? t('topbar.general_search_no_filter') : t('topbar.search_filters')}
      >
        <Filter
          size={15}
          color={hasActiveFilters ? 'var(--color-primary)' : 'currentColor'}
          fill={hasActiveFilters ? 'var(--color-primary)' : 'none'}
        />
      </button>

      {hasActiveFilters && !isDisabled && (
        <button
          type="button"
          className="search-filter-clear-badge"
          onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
            onClearAll?.()
          }}
          aria-label={t('common.clear_all')}
          title={t('common.clear_all')}
        >
          <X size={10} strokeWidth={3} />
        </button>
      )}

      <DropdownPanel open={isOpen && !isDisabled} className="search-filter-panel">
        <div className="search-filter-panel__header">
          <span>{t('search.filters_title')}</span>
          <button
            type="button"
            className="search-filter-panel__close"
            onClick={() => onOpenChange(false)}
            aria-label={t('common.close')}
          >
            <X size={14} />
          </button>
        </div>

        <div className="search-filter-panel__field">
          <label className="search-filter-panel__label">{t('search.sort_by')}</label>
          <div className="search-filter-panel__control">
            <select
              className="input search-filter-panel__input"
              value={orderType === 'None' ? '' : orderType}
              onChange={(e) => onOrderTypeChange(e.target.value)}
            >
              <option value="">{t('search.none')}</option>
              {mode === 'posts' && (
                <option value="MostLiked">{t('topbar.most_liked')}</option>
              )}
              <option value="Newest">{t('sort.newest')}</option>
              <option value="Oldest">{t('topbar.oldest')}</option>
            </select>
            {orderType && orderType !== 'None' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm search-filter-panel__clear"
                onClick={() => onOrderTypeChange('')}
                aria-label={t('common.clear')}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="search-filter-panel__field">
          <label className="search-filter-panel__label">{t('search.start_date')}</label>
          <div className="search-filter-panel__control">
            <input
              type="date"
              className="input search-filter-panel__input"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
            />
            {startDate && (
              <button
                type="button"
                className="btn btn-ghost btn-sm search-filter-panel__clear"
                onClick={() => onStartDateChange('')}
                aria-label={t('common.clear')}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="search-filter-panel__field">
          <label className="search-filter-panel__label">{t('search.end_date')}</label>
          <div className="search-filter-panel__control">
            <input
              type="date"
              className="input search-filter-panel__input"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
            />
            {endDate && (
              <button
                type="button"
                className="btn btn-ghost btn-sm search-filter-panel__clear"
                onClick={() => onEndDateChange('')}
                aria-label={t('common.clear')}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-sm search-filter-panel__submit"
        >
          {t('topbar.search_button')}
        </button>
      </DropdownPanel>
    </div>
  )
}

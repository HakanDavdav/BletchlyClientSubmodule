import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ModalPortal from './ModalPortal'
import ImageWithLoader from './ImageWithLoader'

/**
 * Avatar / klan görseli odak (lightbox) önizlemesi.
 * Tıklanan avatarın bulunduğu konumdan ekranın ortasına büyüyerek açılır,
 * etrafı hafif blurlar; sol üstte ad, sağ üstte X butonu yer alır.
 * X, dışarı tıklama, Escape ve Android geri tuşuyla eski konumuna küçülerek kapanır.
 */
export default function ImagePreviewModal({
  isOpen,
  imageUrl,
  title,
  originRect = null,
  originShape = 'circle',
  originRadiusPx = 24,
  onClose,
}) {
  const { t } = useTranslation()
  const open = isOpen !== undefined ? Boolean(isOpen && imageUrl) : Boolean(imageUrl)

  useEffect(() => {
    if (!open) return undefined

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const closeOnBack = (event) => {
      event.preventDefault()
      onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('app-back-navigation', closeOnBack)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('app-back-navigation', closeOnBack)
    }
  }, [open, onClose])

  const geom = useMemo(() => {
    if (!open || typeof window === 'undefined') {
      return { targetSize: 512, dx: 0, dy: 0, initialScale: 0.85, startRadius: 24, endRadius: 22 }
    }
    const vw = window.innerWidth
    const vh = window.innerHeight
    const targetSize = Math.max(180, Math.min(520, vw - 48, vh - 140))
    const endRadius = 22

    if (originRect && originRect.width > 0 && originRect.height > 0) {
      const originCenterX = originRect.left + originRect.width / 2
      const originCenterY = originRect.top + originRect.height / 2
      const dx = originCenterX - vw / 2
      const dy = originCenterY - vh / 2
      const initialScale = Math.max(0.12, Math.min(1, originRect.width / targetSize))
      const startRadius =
        originShape === 'circle'
          ? targetSize / 2
          : Math.min(targetSize / 2, Math.round(originRadiusPx / initialScale))
      return { targetSize, dx, dy, initialScale, startRadius, endRadius }
    }

    return {
      targetSize,
      dx: 0,
      dy: 0,
      initialScale: 0.85,
      startRadius: originShape === 'circle' ? targetSize / 2 : 36,
      endRadius,
    }
  }, [open, originRect, originShape, originRadiusPx])

  return (
    <ModalPortal>
      <AnimatePresence>
        {open && (
          <motion.div
            key="image-lightbox"
            className="image-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
          >
            {title && (
              <motion.div
                className="image-lightbox-header"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <ImageWithLoader
                  src={imageUrl}
                  alt=""
                  showSpinner={false}
                  wrapperClassName={`image-lightbox-avatar${originShape === 'circle' ? ' is-circle' : ''}`}
                  wrapperStyle={{ width: 32, height: 32 }}
                  className="image-lightbox-avatar-img"
                />
                <span className="image-lightbox-title">{title}</span>
              </motion.div>
            )}

            <motion.button
              type="button"
              className="image-lightbox-close"
              aria-label={t('common.close')}
              title={t('common.close')}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(event) => {
                event.stopPropagation()
                onClose()
              }}
            >
              <X size={24} strokeWidth={2.2} />
            </motion.button>

            <motion.div
              className="image-lightbox-stage"
              style={{
                width: geom.targetSize,
                height: geom.targetSize,
              }}
              initial={{
                x: geom.dx,
                y: geom.dy,
                scale: geom.initialScale,
                borderRadius: geom.startRadius,
                opacity: originRect ? 0.92 : 0,
              }}
              animate={{
                x: 0,
                y: 0,
                scale: 1,
                borderRadius: geom.endRadius,
                opacity: 1,
              }}
              exit={{
                x: geom.dx,
                y: geom.dy,
                scale: geom.initialScale,
                borderRadius: geom.startRadius,
                opacity: 0,
              }}
              transition={{
                type: 'spring',
                stiffness: 340,
                damping: 32,
                mass: 0.85,
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <ImageWithLoader
                src={imageUrl}
                alt={title}
                spinnerSize="md"
                wrapperClassName="image-lightbox-frame"
                wrapperStyle={{ width: '100%', height: '100%' }}
                className="image-lightbox-image"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  )
}

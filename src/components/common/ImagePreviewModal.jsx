import { useEffect } from 'react'
import ModalPortal from './ModalPortal'
import ModalHeader from './ModalHeader'
import ImageWithLoader from './ImageWithLoader'

/**
 * Avatar / klan görseli büyük önizleme modalı.
 * X, dışarı tıklama, Escape ve Android geri tuşuyla kapanır.
 */
export default function ImagePreviewModal({ imageUrl, title, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const closeOnBack = (event) => {
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('app-back-navigation', closeOnBack)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('app-back-navigation', closeOnBack)
    }
  }, [onClose])

  return (
    <ModalPortal>
      <div className="modal-overlay modal-overlay--tall" onClick={onClose}>
        <div
          className="modal-box image-preview-modal-box"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(event) => event.stopPropagation()}
        >
          <ModalHeader
            title={title}
            onClose={onClose}
            style={{ padding: '0 0 12px 0', marginBottom: 14 }}
          />
          <ImageWithLoader
            src={imageUrl}
            alt={title}
            spinnerSize="md"
            wrapperClassName="image-preview-modal-frame"
            wrapperStyle={{ height: 'auto', aspectRatio: '1 / 1' }}
            className="image-preview-modal-image"
          />
        </div>
      </div>
    </ModalPortal>
  )
}

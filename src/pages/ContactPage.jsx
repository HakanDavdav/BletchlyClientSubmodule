import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { toast } from 'react-hot-toast'
import BackButton from '../components/common/BackButton'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { identityApi } from '../api/identityApi'

export default function ContactPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const reportMessage = location.state?.reportMessage || ''
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: reportMessage
  })
  const [hasSubmitted, setHasSubmitted] = useState(false)

  useEffect(() => {
    if (!reportMessage) return
    setFormData((prev) => ({ ...prev, message: reportMessage }))
  }, [reportMessage])

  const contactMutation = useMutation({
    mutationFn: (dto) => identityApi.submitContactMessage(dto),
    meta: { showErrorToast: true },
    onSuccess: () => {
      setHasSubmitted(false)
      setFormData({ name: '', email: '', message: '' })
      toast.success(t('contact.success_msg'), { duration: 4000 })
    },
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const canSubmit = formData.name.trim() !== '' && formData.email.trim() !== '' && formData.message.trim() !== ''

  const handleSubmit = (e) => {
    e.preventDefault()

    if (!canSubmit) {
      setHasSubmitted(true)
      return
    }

    contactMutation.mutate({
      name: formData.name.trim(),
      email: formData.email.trim(),
      message: formData.message.trim(),
    })
  }

  return (
    <div className="flex-col gap-4" style={{ paddingBottom: 60 }}>
      {/* Back Button */}
      <div className="flex items-center gap-3 px-2" style={{ marginBottom: 16 }}>
        <BackButton style={{ marginBottom: 0 }} />
      </div>

      {/* Header */}
      <div className="page-header-row">
        <div className="page-header-icon">
          <Mail size={22} color="#fff" />
        </div>
        <div>
          <h1 className="page-header-title">{t('footer.contact')}</h1>
          <p className="page-header-subtitle">{t('contact.desc')}</p>
        </div>
      </div>

      {/* Form Content */}
      <div style={{ marginTop: 24 }}>
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-lg">
          
          <div className="form-group">
            <label className="form-label">{t('contact.name')}</label>
            <input 
              className={`input ${hasSubmitted && !formData.name.trim() ? 'error' : ''}`}
              type="text" 
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="John Doe"
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t('auth.email')}</label>
            <input 
              className={`input ${hasSubmitted && !formData.email.trim() ? 'error' : ''}`}
              type="email" 
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="john@example.com"
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t('contact.message')}</label>
            <textarea 
              className={`input textarea textarea--autogrow ${hasSubmitted && !formData.message.trim() ? 'error' : ''}`}
              name="message"
              value={formData.message}
              onChange={handleChange}
              style={{ 
                minHeight: 120, 
                paddingTop: 12 
              }}
              placeholder={t('contact.message_placeholder')}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary w-full"
            disabled={contactMutation.isPending}
            style={{ marginTop: 16 }}
          >
            {contactMutation.isPending ? t('common.sending') : t('common.send')}
          </button>
          
        </form>
      </div>


    </div>
  )
}

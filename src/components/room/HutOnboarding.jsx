import { useEffect, useRef, useState } from 'react'
import { BellRing, Check, Mic, ShieldCheck, Volume2, X } from 'lucide-react'
import { Room, createAudioAnalyser, createLocalAudioTrack } from 'livekit-client'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import ModalPortal from '../common/ModalPortal'
import HutIcon from './HutIcon'
import useChatNavigation from '../../hooks/useChatNavigation'
import useRoomStore from '../../store/roomStore'
import { AUDIO_INPUT_STORAGE_KEY, completeOnboarding, playSpeakerTestTone, startChatCall } from '../../utils/livekitRoom'
import { enableAndSyncNativePush, isNativePushSupported } from '../../utils/pushNotifications'

const STEPS = ['microphone', 'devices', 'notifications', 'rules', 'done']

function MicrophoneStep({ onNext }) {
  const { t } = useTranslation()
  const [denied, setDenied] = useState(false)

  const request = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      onNext()
    } catch {
      setDenied(true)
    }
  }

  return (
    <>
      <Mic size={36} className="hut-onboarding__icon" />
      <h3>{t('hut.onboarding.mic_title')}</h3>
      <p className="text-muted">{t('hut.onboarding.mic_desc')}</p>
      {denied && <p className="hut-onboarding__error">{t('hut.mic_denied')}</p>}
      <button type="button" className="btn btn-primary" onClick={request}>
        {t('hut.onboarding.mic_allow')}
      </button>
    </>
  )
}

function DevicesStep({ onNext }) {
  const { t } = useTranslation()
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState(localStorage.getItem(AUDIO_INPUT_STORAGE_KEY) || '')
  const [level, setLevel] = useState(0)
  const frameRef = useRef(0)

  useEffect(() => {
    Room.getLocalDevices('audioinput').then(setDevices).catch(() => setDevices([]))
  }, [])

  // Live input meter on the chosen microphone.
  useEffect(() => {
    let cancelled = false
    let track = null
    let analyser = null
    createLocalAudioTrack(deviceId ? { deviceId } : undefined)
      .then((created) => {
        if (cancelled) {
          created.stop()
          return
        }
        track = created
        analyser = createAudioAnalyser(created)
        const tick = () => {
          setLevel(analyser.calculateVolume())
          frameRef.current = requestAnimationFrame(tick)
        }
        tick()
      })
      .catch(() => setLevel(0))
    return () => {
      cancelled = true
      cancelAnimationFrame(frameRef.current)
      analyser?.cleanup()
      track?.stop()
    }
  }, [deviceId])

  const choose = (value) => {
    setDeviceId(value)
    if (value) localStorage.setItem(AUDIO_INPUT_STORAGE_KEY, value)
    else localStorage.removeItem(AUDIO_INPUT_STORAGE_KEY)
  }

  return (
    <>
      <Volume2 size={36} className="hut-onboarding__icon" />
      <h3>{t('hut.onboarding.devices_title')}</h3>
      <p className="text-muted">{t('hut.onboarding.devices_desc')}</p>
      <label className="hut-onboarding__field">
        <span>{t('hut.onboarding.microphone')}</span>
        <select className="input" value={deviceId} onChange={(event) => choose(event.target.value)}>
          <option value="">{t('hut.onboarding.default_device')}</option>
          {devices.map((device) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || device.deviceId}
            </option>
          ))}
        </select>
      </label>
      <div className="hut-meter" aria-label={t('hut.onboarding.input_level')}>
        <div className="hut-meter__fill" style={{ width: `${Math.min(100, Math.round(level * 140))}%` }} />
      </div>
      <button type="button" className="btn btn-outline" onClick={playSpeakerTestTone}>
        {t('hut.onboarding.test_speaker')}
      </button>
      <button type="button" className="btn btn-primary" onClick={onNext}>
        {t('hut.onboarding.sounds_good')}
      </button>
    </>
  )
}

function NotificationsStep({ onNext }) {
  const { t } = useTranslation()
  const native = isNativePushSupported()

  const allow = async () => {
    const granted = await enableAndSyncNativePush({ requestPermission: true })
    if (!granted) toast(t('hut.onboarding.notifications_denied'))
    onNext()
  }

  return (
    <>
      <BellRing size={36} className="hut-onboarding__icon" />
      <h3>{t('hut.onboarding.notifications_title')}</h3>
      <p className="text-muted">{native ? t('hut.onboarding.notifications_desc') : t('hut.onboarding.notifications_web')}</p>
      {native ? (
        <>
          <button type="button" className="btn btn-primary" onClick={allow}>
            {t('hut.onboarding.notifications_allow')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onNext}>
            {t('hut.onboarding.later')}
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-primary" onClick={onNext}>
          {t('common.next')}
        </button>
      )}
    </>
  )
}

function RulesStep({ onNext }) {
  const { t } = useTranslation()
  return (
    <>
      <ShieldCheck size={36} className="hut-onboarding__icon" />
      <h3>{t('hut.onboarding.rules_title')}</h3>
      <ul className="hut-onboarding__rules">
        <li>{t('hut.onboarding.rule_not_recorded')}</li>
        <li>{t('hut.onboarding.rule_respect')}</li>
        <li>{t('hut.onboarding.rule_moderation')}</li>
        <li>{t('hut.onboarding.rule_capacity')}</li>
      </ul>
      <button type="button" className="btn btn-primary" onClick={onNext}>
        {t('hut.onboarding.agree')}
      </button>
    </>
  )
}

function DoneStep({ onFinish, finishing }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="hut-onboarding__done">
        <HutIcon size={56} color="var(--color-primary)" />
        <Check size={20} />
      </span>
      <h3>{t('hut.onboarding.done_title')}</h3>
      <p className="text-muted">{t('hut.onboarding.done_desc')}</p>
      <button type="button" className="btn btn-primary" onClick={onFinish} disabled={finishing}>
        {t('hut.onboarding.enter')}
      </button>
    </>
  )
}

/** The setup steps one at a time: microphone, devices, call notifications, rules. The last one records HutOnboardedAt, then onFinish goes on with what the setup was opened for. */
function OnboardingSteps({ onFinish }) {
  const { t } = useTranslation()
  const [step, setStep] = useState(0)
  const [finishing, setFinishing] = useState(false)

  const next = () => setStep((current) => Math.min(current + 1, STEPS.length - 1))

  const finish = async () => {
    setFinishing(true)
    try {
      await completeOnboarding()
      await onFinish()
    } catch {
      toast.error(t('hut.error_generic'))
    } finally {
      setFinishing(false)
    }
  }

  return (
    <>
      <div className="hut-onboarding__steps" aria-hidden="true">
        {STEPS.map((name, index) => (
          <span key={name} className={index <= step ? 'is-done' : ''} />
        ))}
      </div>
      <div className="hut-onboarding__body">
        {STEPS[step] === 'microphone' && <MicrophoneStep onNext={next} />}
        {STEPS[step] === 'devices' && <DevicesStep onNext={next} />}
        {STEPS[step] === 'notifications' && <NotificationsStep onNext={next} />}
        {STEPS[step] === 'rules' && <RulesStep onNext={next} />}
        {STEPS[step] === 'done' && <DoneStep onFinish={finish} finishing={finishing} />}
      </div>
    </>
  )
}

/** First-entry Hut setup as a modal over any page: a tribe Hut, or the rest of the setup after a first answered call. */
export default function HutOnboarding() {
  const { t } = useTranslation()
  const onboarding = useRoomStore((state) => state.onboarding)
  const closeOnboarding = useRoomStore((state) => state.closeOnboarding)

  if (!onboarding) return null

  const finish = async () => {
    closeOnboarding()
    await onboarding.resume?.()
  }

  return (
    <ModalPortal>
      <div className="modal-overlay" role="presentation">
        <div className="modal-box hut-onboarding" role="dialog" aria-modal="true" aria-label={t('hut.onboarding.title')}>
          <div className="modal-header">
            <div className="hut-onboarding__brand">
              <HutIcon size={22} color="var(--color-primary)" />
              <h2 className="modal-title">{t('hut.onboarding.title')}</h2>
            </div>
            <button type="button" className="btn-icon" onClick={closeOnboarding} aria-label={t('common.close')}>
              <X size={18} />
            </button>
          </div>
          <OnboardingSteps onFinish={finish} />
        </div>
      </div>
    </ModalPortal>
  )
}

/**
 * First-entry Hut setup from a chat call (&hut=setup), inside the chat block in place of the list and thread: the Hut
 * mark (drawn from the floor up as the block fades in), a word on joining Hut and "connect account", then the steps in
 * the same place. Back closes it like any step; when it is done it leaves the history and the call to peer starts.
 */
export function HutOnboardingPanel({ peer }) {
  const { t } = useTranslation()
  const chatNav = useChatNavigation()
  const [confirmed, setConfirmed] = useState(false)

  const finish = async () => {
    chatNav.back()
    await startChatCall(peer)
  }

  return (
    <section className="hut-onboarding-panel" aria-label={t('hut.onboarding.title')}>
      <div className="hut-onboarding hut-onboarding--panel">
        {confirmed ? (
          <OnboardingSteps onFinish={finish} />
        ) : (
          <div className="hut-onboarding__intro">
            <HutIcon size={112} color="var(--color-primary)" className="hut-onboarding__mark" />
            <h3>{t('hut.onboarding.intro_title')}</h3>
            <p className="text-muted">{t('hut.onboarding.intro_desc')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setConfirmed(true)}>
              {t('hut.onboarding.connect_account')}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

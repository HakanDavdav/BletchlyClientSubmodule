import { useEffect, useState } from 'react'
import { AudioLines } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { DropdownHeader, DropdownOption, DropdownPanel } from '../common/Dropdown'
import useDismiss from '../../hooks/useDismiss'
import useRoomStore from '../../store/roomStore'
import { listMicrophones, switchMicrophone, toggleNoiseSuppression, watchMicrophoneLevel } from '../../utils/livekitRoom'
import { isNoiseSuppressionSupported } from '../../utils/noiseSuppression'

/** In-call microphone choice, optional AI noise suppression, and a live input meter, above the call controls. */
export default function MicrophoneMenu({ anchorRef, onClose }) {
  const { t } = useTranslation()
  const panelRef = useDismiss(anchorRef, onClose)
  const noiseSuppression = useRoomStore((state) => state.noiseSuppression)
  const [devices, setDevices] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [level, setLevel] = useState(0)
  const [togglingNoise, setTogglingNoise] = useState(false)

  useEffect(() => {
    listMicrophones().then((result) => {
      setDevices(result.devices)
      setActiveId(result.activeId)
    })
  }, [])

  // Started again after a device switch or processor toggle so the meter reads the current audio track.
  useEffect(() => watchMicrophoneLevel(setLevel), [activeId, noiseSuppression])

  const choose = (deviceId) => {
    switchMicrophone(deviceId)
      .then(() => setActiveId(deviceId))
      .catch(() => toast.error(t('hut.mic_switch_failed')))
  }

  const handleToggleNoise = async () => {
    if (togglingNoise) return
    setTogglingNoise(true)
    try {
      await toggleNoiseSuppression()
    } finally {
      setTogglingNoise(false)
    }
  }

  return (
    <DropdownPanel ref={panelRef} className="hut-mic-menu" role="menu" aria-label={t('hut.microphone_settings')}>
      <DropdownHeader>{t('hut.onboarding.microphone')}</DropdownHeader>
      {devices.map((device) => (
        <DropdownOption
          key={device.deviceId}
          role="menuitemradio"
          aria-checked={device.deviceId === activeId}
          active={device.deviceId === activeId}
          onClick={() => choose(device.deviceId)}
        >
          <span className="truncate">{device.label || t('hut.onboarding.default_device')}</span>
        </DropdownOption>
      ))}
      {isNoiseSuppressionSupported && (
        <div className="hut-mic-menu__group">
          <DropdownOption
            role="menuitemcheckbox"
            aria-checked={noiseSuppression}
            className="hut-mic-menu__toggle"
            disabled={togglingNoise}
            onClick={handleToggleNoise}
          >
            <AudioLines size={15} className="hut-mic-menu__toggle-icon" aria-hidden="true" />
            <span className="truncate">{t('hut.noise_suppression')}</span>
            <span className={`hut-switch${noiseSuppression ? ' is-on' : ''}`} aria-hidden="true" />
          </DropdownOption>
        </div>
      )}
      <div className="hut-mic-menu__level">
        <span>{t('hut.onboarding.input_level')}</span>
        <div className="hut-meter">
          <div className="hut-meter__fill" style={{ width: `${Math.min(100, Math.round(level * 140))}%` }} />
        </div>
      </div>
    </DropdownPanel>
  )
}

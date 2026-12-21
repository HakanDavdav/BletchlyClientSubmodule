import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { DropdownHeader, DropdownOption, DropdownPanel } from '../common/Dropdown'
import useDismiss from '../../hooks/useDismiss'
import { listMicrophones, switchMicrophone, watchMicrophoneLevel } from '../../utils/livekitRoom'

/** In-call microphone choice with a live input meter, above the call controls. */
export default function MicrophoneMenu({ anchorRef, onClose }) {
  const { t } = useTranslation()
  const panelRef = useDismiss(anchorRef, onClose)
  const [devices, setDevices] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [level, setLevel] = useState(0)

  useEffect(() => {
    listMicrophones().then((result) => {
      setDevices(result.devices)
      setActiveId(result.activeId)
    })
  }, [])

  // Started again after a switch: the meter has to read the new microphone's track.
  useEffect(() => watchMicrophoneLevel(setLevel), [activeId])

  const choose = (deviceId) => {
    switchMicrophone(deviceId)
      .then(() => setActiveId(deviceId))
      .catch(() => toast.error(t('hut.mic_switch_failed')))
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
      <div className="hut-mic-menu__level">
        <span>{t('hut.onboarding.input_level')}</span>
        <div className="hut-meter">
          <div className="hut-meter__fill" style={{ width: `${Math.min(100, Math.round(level * 140))}%` }} />
        </div>
      </div>
    </DropdownPanel>
  )
}

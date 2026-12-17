import { useContext } from 'react'
import { AudioLines, Mic, MicOff } from 'lucide-react'
import { VoiceInputContext } from '../../context/VoiceInputContext'

export default function HandsFreeControl() {
  const { controller, snapshot, supported, disable } = useContext(VoiceInputContext)
  const { enabled, mode, status, error } = snapshot
  const label = !enabled ? 'Enable hands-free' : mode === 'command' ? 'Listening to your request…'
    : mode === 'paused' ? 'Hands-free paused' : mode === 'manual' ? 'Microphone in use'
      : status === 'starting' ? 'Connecting microphone…' : 'Say “Hey Echo”'
  return <div className="sv-hands-free" aria-label="Hands-free voice control">
    <div className="sv-hands-free-inner"><AudioLines size={19} aria-hidden="true" /><div><strong>Hey Echo</strong><span role="status">{enabled ? label : 'Speak to Echo from any page'}</span></div>
      <button type="button" className="text-button" aria-pressed={enabled} disabled={!supported} onClick={() => enabled ? disable() : controller.enable()}>{enabled ? <MicOff size={16} /> : <Mic size={16} />}{enabled ? 'Turn off' : 'Enable hands-free'}</button>
    </div>
    {(!enabled || error) && <p className="field-note">{error || (!supported ? 'Voice recognition is unavailable in this browser. You can still type to Echo.' : 'Allow the microphone once, then say “Hey Echo, find pizza”. Active in this tab; your browser may process audio online.')}</p>}
  </div>
}

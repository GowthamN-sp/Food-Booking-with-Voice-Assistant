import { useId } from 'react'
import { Mic, MicOff, Search, X } from 'lucide-react'
import PropTypes from 'prop-types'
import useSpeechInput from '../hooks/useSpeechInput'

export default function MenuSearch({ value, onChange, onSubmit }) {
  const id = useId()
  const voice = useSpeechInput({ onTranscript: onChange })
  return <div className="menu-search-block"><form className="menu-search" role="search" onSubmit={event => { event.preventDefault(); onSubmit?.() }}><label htmlFor={id} className="sr-only">Search dishes</label><Search size={19} aria-hidden="true" /><input id={id} type="search" value={value} onChange={event => onChange(event.target.value)} placeholder="Search dishes, flavours, or cuisines" enterKeyHint="search" autoComplete="off" aria-describedby={voice.error || voice.listening ? `${id}-status` : undefined} />{value && <button type="button" className="icon-button" onClick={() => { onChange(''); document.getElementById(id)?.focus() }} aria-label="Clear search"><X size={18} /></button>}<button type="button" className={`icon-button search-mic ${voice.listening ? 'is-listening' : ''}`} aria-label={voice.listening ? 'Stop voice search' : 'Search with Echo microphone'} aria-pressed={voice.listening} onClick={voice.listening ? voice.stop : voice.start}>{voice.listening ? <MicOff size={19} /> : <Mic size={19} />}</button></form>{(voice.error || voice.listening) && <p id={`${id}-status`} className="field-note" role="status">{voice.error || (voice.status === 'transcribing' ? 'Transcribing…' : 'Listening… Say a dish name.')}</p>}</div>
}
MenuSearch.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired, onSubmit: PropTypes.func }

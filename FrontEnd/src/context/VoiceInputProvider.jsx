import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import { SpeechController, initialVoiceState } from '../utils/speechController'
import { VoiceInputContext } from './VoiceInputContext'

export default function VoiceInputProvider({ children }) {
  const navigate = useNavigate()
  const [snapshot, setSnapshot] = useState(initialVoiceState)
  const [pending, setPending] = useState(null)
  const sequence = useRef(0)
  const handlers = useRef({})
  handlers.current = {
    wake: () => navigate('/echo'),
    command: text => { setPending({ id: ++sequence.current, text }); navigate('/echo') },
  }
  const [controller] = useState(() => new SpeechController({
    getRecognition: () => window.SpeechRecognition || window.webkitSpeechRecognition,
    onChange: setSnapshot,
    onWake: () => handlers.current.wake(),
    onCommand: text => handlers.current.command(text),
  }))
  const [supported] = useState(() => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))
  useEffect(() => {
    const visibility = () => document.hidden ? controller.pause('hidden') : controller.resume('hidden')
    const pageHide = () => { controller.disable(); setPending(null) }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', pageHide)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', pageHide)
      controller.disable()
    }
  }, [controller])
  const acknowledge = useCallback(id => {
    setPending(previous => previous?.id === id ? null : previous)
    controller.resume('delivery')
  }, [controller])
  const disable = () => { setPending(null); controller.disable() }
  return <VoiceInputContext.Provider value={{ controller, snapshot, supported, pending, acknowledge, disable }}>{children}</VoiceInputContext.Provider>
}

VoiceInputProvider.propTypes = { children: PropTypes.node.isRequired }

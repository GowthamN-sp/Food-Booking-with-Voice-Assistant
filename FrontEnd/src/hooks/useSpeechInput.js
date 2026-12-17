import { useContext, useEffect, useRef, useState } from 'react'
import { VoiceInputContext } from '../context/VoiceInputContext'

/** Manual input and wake commands share a single microphone across the app. */
export default function useSpeechInput({ language = 'en-IN', onTranscript, onFinal, receiveWake = false }) {
  const { controller, snapshot, pending, acknowledge } = useContext(VoiceInputContext)
  const callbacks = useRef({ onTranscript, onFinal })
  callbacks.current = { onTranscript, onFinal }
  const owner = useRef(Symbol('voice-input'))
  const consumed = useRef(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  useEffect(() => {
    const sessionOwner = owner.current
    return () => controller.stopManual(sessionOwner)
  }, [controller])
  useEffect(() => {
    if (receiveWake) controller.setLanguage(language)
  }, [controller, language, receiveWake])
  useEffect(() => {
    if (!receiveWake || !pending || consumed.current === pending.id) return
    // Wait until the destination chat has mounted, including StrictMode's effect replay.
    const timer = window.setTimeout(() => {
      consumed.current = pending.id
      callbacks.current.onTranscript?.(pending.text)
      callbacks.current.onFinal?.(pending.text)
      acknowledge(pending.id)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [acknowledge, pending, receiveWake])
  useEffect(() => {
    if (receiveWake && snapshot.mode === 'command' && snapshot.transcript) callbacks.current.onTranscript?.(snapshot.transcript)
  }, [receiveWake, snapshot.mode, snapshot.transcript])
  const stop = () => {
    controller.stopManual(owner.current)
    if (receiveWake) controller.cancelCommand()
    setError('')
    setStatus('idle')
  }
  const start = () => {
    window.speechSynthesis?.cancel()
    controller.startManual(owner.current, {
      language,
      onTranscript: text => callbacks.current.onTranscript?.(text),
      onFinal: text => callbacks.current.onFinal?.(text),
      onState: (value, message) => { setStatus(value); setError(message) },
    })
  }
  const wakeListening = receiveWake && snapshot.mode === 'command'
  const currentStatus = wakeListening ? snapshot.status : status
  return { status: currentStatus, error, start, stop, listening: ['starting', 'listening', 'transcribing'].includes(currentStatus) }
}

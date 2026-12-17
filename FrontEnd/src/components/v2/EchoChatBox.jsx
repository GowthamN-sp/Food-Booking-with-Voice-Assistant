import { useContext, useEffect, useRef, useState } from 'react'
import { Send, AudioLines, Bot, UserRound, Mic, MicOff, VolumeX, Trash2, Square, ArrowDown } from 'lucide-react'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import { VoiceInputContext } from '../../context/VoiceInputContext'
import { apiFetch } from '../../config'
import useSpeechInput from '../../hooks/useSpeechInput'
import FoodCard from '../FoodCard'
import EchoReply from './EchoReply'

const intro = 'Hi, I’m Echo. Tell me what you’re craving, give me a budget, or ask me to help with your cart.'
const prompts = ['Meal under 400', 'Show me South Indian dishes', 'What is in my cart?']
const languages = [{ value: 'en-IN', label: 'English' }, { value: 'kn-IN', label: 'ಕನ್ನಡ' }, { value: 'hi-IN', label: 'हिन्दी' }]
export default function EchoChatBox() {
  const { sessionId, isLoggedIn, fetchFoodData } = useContext(GlobalStateContext)
  const { controller } = useContext(VoiceInputContext)
  const [text, setText] = useState('')
  const [messages, setMessages] = useState([{ role: 'assistant', content: intro, items: [] }])
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState('idle')
  const [notice, setNotice] = useState('')
  const [language, setLanguage] = useState(() => localStorage.getItem('savoraEchoLanguage') || 'en-IN')
  const [newReply, setNewReply] = useState(false)
  const mounted = useRef(true)
  const request = useRef(null)
  const sending = useRef(false)
  const followLatest = useRef(true)
  const history = useRef(null)
  const speech = useRef(null)
  const processingPause = useRef(Symbol('echo-processing'))
  const speakingPause = useRef(Symbol('echo-speaking'))
  const voice = useSpeechInput({ language, receiveWake: true, onTranscript: setText, onFinal: heard => sendMessage(heard, true) })
  const currentState = voice.listening ? voice.status : voice.status === 'error' ? 'error' : state
  useEffect(() => {
    if (followLatest.current && history.current) history.current.scrollTop = history.current.scrollHeight
    else setNewReply(true)
  }, [messages])
  useEffect(() => {
    mounted.current = true
    const processingKey = processingPause.current
    const speakingKey = speakingPause.current
    return () => {
      mounted.current = false
      request.current?.abort()
      speech.current = null
      window.speechSynthesis?.cancel()
      controller.resume(processingKey)
      controller.resume(speakingKey)
    }
  }, [controller])
  useEffect(() => {
    let active = true
    if (isLoggedIn) apiFetch('/v2/echo/history/').then(response => response.ok ? response.json() : null).then(data => {
      if (active && data?.messages?.length) setMessages(previous => previous.length === 1 ? data.messages.map(message => ({ role: message.role, content: message.content, items: [] })) : previous)
    }).catch(() => { if (active) setNotice('Saved conversation could not be loaded. You can start a new one.') })
    return () => { active = false }
  }, [isLoggedIn])
  const patchAssistant = patch => {
    if (!mounted.current) return
    setMessages(previous => {
      const updated = [...previous]
      const last = updated.length - 1
      updated[last] = { ...updated[last], ...patch, content: patch.delta ? updated[last].content + patch.delta : patch.content ?? updated[last].content }
      delete updated[last].delta
      return updated
    })
  }
  const stopSpeaking = () => {
    speech.current = null
    window.speechSynthesis?.cancel()
    controller.resume(speakingPause.current)
  }
  const speak = reply => {
    if (!reply || !window.speechSynthesis) return
    stopSpeaking()
    controller.pause(speakingPause.current)
    voice.stop()
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(reply.replace(/[|*#`]/g, '').slice(0, 1500))
    speech.current = utterance
    utterance.lang = language
    utterance.rate = .95
    utterance.onstart = () => { if (speech.current === utterance && mounted.current) setState('speaking') }
    const finish = () => {
      if (speech.current !== utterance) return
      speech.current = null
      controller.resume(speakingPause.current)
      if (mounted.current) setState('idle')
    }
    utterance.onend = finish
    utterance.onerror = finish
    try { window.speechSynthesis.speak(utterance) } catch { finish() }
  }
  async function sendMessage(message, fromVoice = false) {
    if (!message.trim() || sending.current) return
    sending.current = true
    controller.pause(processingPause.current)
    stopSpeaking()
    voice.stop()
    setText('')
    setNotice('')
    setState('thinking')
    setBusy(true)
    followLatest.current = true
    setNewReply(false)
    setMessages(previous => [...previous, { role: 'user', content: message.trim(), items: [] }, { role: 'assistant', content: '', items: [] }])
    const abortController = new AbortController()
    request.current = abortController
    let reply = ''
    let toolReply = ''
    try {
      const response = await apiFetch('/v2/echo/stream/', { method: 'POST', body: JSON.stringify({ message: message.trim(), sessionId }), signal: abortController.signal })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw Error(body.error || 'Echo could not connect. Please try again.')
      }
      if (!response.body) throw Error('Streaming is unavailable here. Please use the menu.')
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      const consume = async frame => {
        const lines = frame.split('\n')
        const label = lines.find(line => line.startsWith('event:'))?.slice(6).trim()
        const raw = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
        if (!label || !raw) return
        let payload
        try { payload = JSON.parse(raw) } catch { return }
        if (label === 'tool.completed') {
          toolReply = typeof payload.reply === 'string' ? payload.reply : ''
          patchAssistant({ items: Array.isArray(payload.items) ? payload.items : [], summary: payload.tool === 'build_meal' ? toolReply : '' })
          if (payload.tool === 'update_cart') { await fetchFoodData(); if (mounted.current) setNotice('Cart updated. Review your selection before checkout.') }
        } else if (label === 'text.delta') {
          const delta = String(payload.text || '')
          reply += delta
          patchAssistant({ delta })
        }
      }
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
        let boundary
        while ((boundary = buffer.indexOf('\n\n')) !== -1) { const frame = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2); await consume(frame) }
      }
      buffer += decoder.decode()
      if (buffer.trim()) await consume(buffer)
      patchAssistant({ content: reply.trim() || toolReply || 'Explore the suggested dishes below, or try another request.' })
      if (mounted.current) { setState('idle'); if (fromVoice) speak(reply.trim() || toolReply) }
    } catch (error) {
      if (abortController.signal.aborted) {
        patchAssistant({ content: reply.trim() || 'Response stopped.', error: 'The response was interrupted. Check your cart for any changes already completed.' })
        if (mounted.current) setState('interrupted')
        await fetchFoodData()
      } else {
        patchAssistant({ error: error.message || 'Echo is unavailable. You can still browse the menu.' })
        if (mounted.current) setState('error')
      }
    } finally {
      sending.current = false
      controller.resume(processingPause.current)
      if (mounted.current) setBusy(false)
    }
  }
  const clearHistory = async () => {
    if (sending.current) return
    stopSpeaking()
    voice.stop()
    if (isLoggedIn) {
      try { const response = await apiFetch('/v2/echo/history/', { method: 'DELETE' }); if (!response.ok) throw Error() }
      catch { setNotice('Could not clear your saved conversation. Please try again.'); return }
    }
    setMessages([{ role: 'assistant', content: intro, items: [] }])
    setState('idle')
    setNotice('Conversation cleared.')
  }
  const latest = () => { followLatest.current = true; setNewReply(false); if (history.current) history.current.scrollTop = history.current.scrollHeight }
  return <section className="sv-chat-box" aria-label="Echo assistant">
    <header className="sv-chat-heading"><span className={`echo-mark echo-state-${currentState}`}><AudioLines size={24} /></span><div><strong>Echo</strong><small>Your food companion</small></div><span className="echo-status" role="status">{currentState === 'idle' ? 'Ready to help' : currentState[0].toUpperCase() + currentState.slice(1)}</span></header>
    <div className="sv-chat-voice-controls"><label><span className="sr-only">Conversation language</span><select aria-label="Conversation language" value={language} disabled={busy || voice.listening} onChange={event => { setLanguage(event.target.value); localStorage.setItem('savoraEchoLanguage', event.target.value) }}>{languages.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><button type="button" className="text-button" disabled={busy} onClick={clearHistory}><Trash2 size={16} /> Clear chat</button>{currentState === 'speaking' && <button type="button" className="text-button" onClick={() => { stopSpeaking(); setState('interrupted') }}><VolumeX size={17} /> Stop voice</button>}</div>
    {(notice || voice.error) && <p className="field-note" role="status">{voice.error || notice}</p>}
    <div className="sv-chat-history" ref={history} role="log" aria-live="polite" aria-busy={busy} tabIndex={0} aria-label="Conversation" onScroll={event => { const element = event.currentTarget; followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 60; if (followLatest.current) setNewReply(false) }}>
      {messages.map((message, index) => <div className={`sv-chat-bubble sv-chat-${message.role}`} key={index}><div className="sv-chat-author">{message.role === 'user' ? <UserRound size={14} /> : <Bot size={14} />}{message.role === 'user' ? 'You' : 'Echo'}</div>{message.role === 'user' ? <p>{message.content}</p> : <EchoReply content={message.content || (busy ? 'Thinking…' : '')} hasMenuItems={message.items?.length > 0} />}{message.summary && !/subtotal/i.test(message.content) && <EchoReply content={message.summary} />}{message.error && <p className="chat-error" role="alert">{message.error}</p>}{message.items?.length > 0 && <div className="cards-grid sv-chat-items">{message.items.map(food => <FoodCard item={food} key={food.FoodID} />)}</div>}</div>)}
    </div>
    {newReply && <button className="text-button latest-reply" onClick={latest}><ArrowDown size={16} /> Latest reply</button>}
    {messages.length === 1 && <div className="echo-prompts" aria-label="Suggested prompts">{prompts.map(prompt => <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>)}</div>}
    <form className="sv-chat-form" onSubmit={event => { event.preventDefault(); sendMessage(text) }}><button className={`icon-button ${voice.listening ? 'is-listening' : ''}`} type="button" disabled={busy} aria-label={voice.listening ? 'Stop microphone' : 'Start microphone'} aria-pressed={voice.listening} onClick={() => { if (voice.listening) voice.stop(); else { stopSpeaking(); setState('idle'); voice.start() } }}>{voice.listening ? <MicOff size={19} /> : <Mic size={19} />}</button><input value={text} onChange={event => setText(event.target.value)} enterKeyHint="send" maxLength={500} aria-label="Ask Echo" placeholder={voice.listening ? 'Listening to you…' : 'Tell Echo what you’re craving'} autoComplete="off" />{busy ? <button type="button" className="echo-send" aria-label="Stop response" onClick={() => request.current?.abort()}><Square size={17} /></button> : <button className="echo-send" type="submit" disabled={!text.trim()} aria-label="Send message"><Send size={18} /></button>}</form><small className="field-note">Echo helps with your menu and cart. Review your cart to check out.</small>
  </section>
}

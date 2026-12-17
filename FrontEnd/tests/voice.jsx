// Isolated browser integration fixture; never imported by the production app.
/* eslint-disable react-refresh/only-export-components -- Standalone integration fixture. */
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import VoiceInputProvider from '../src/context/VoiceInputProvider'
import { GlobalStateContext } from '../src/context/GlobalStateContext'
import HandsFreeControl from '../src/components/v2/HandsFreeControl'
import EchoChatBox from '../src/components/v2/EchoChatBox'
import MenuSearch from '../src/components/MenuSearch'
import '../src/styles/savora-theme.css'
import '../src/styles/savora-v2.css'
import '../src/styles/savora-completion.css'

const instances = [], requests = [], errors = [], results = []
let currentMic = null, spoken = null, releaseReply = null
addEventListener('error', event => errors.push(event.message))
addEventListener('unhandledrejection', event => errors.push(String(event.reason)))
class Recognition {
  constructor() { instances.push(this); this.results = [] }
  start() {
    if (currentMic) errors.push('Concurrent microphones')
    currentMic = this
    this.onstart?.()
  }
  abort() { if (currentMic === this) currentMic = null; this.onend?.() }
  result(text) {
    this.results.push(Object.assign([{ transcript: text }], { isFinal: true }))
    this.onresult?.({ resultIndex: this.results.length - 1, results: this.results })
  }
  end() { if (currentMic === this) currentMic = null; this.onend?.() }
}
window.SpeechRecognition = Recognition
window.webkitSpeechRecognition = undefined
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  cancel() { const previous = spoken; spoken = null; previous?.onerror?.({ error: 'canceled' }) },
  speak(utterance) { spoken = utterance; utterance.onstart?.() },
} })
window.fetch = async (input, options = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin)
  if (url.pathname !== '/v2/echo/stream/') throw Error(`Unexpected fixture request: ${url.pathname}`)
  requests.push(JSON.parse(options.body).message)
  await new Promise(resolve => { releaseReply = resolve })
  if (options.signal.aborted) throw new DOMException('Aborted', 'AbortError')
  const body = `event: text.delta\ndata: ${JSON.stringify({ text: 'Here are some dishes for you.' })}\n\n`
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
}

function Search() {
  const [value, setValue] = useState('')
  return <main><h2>Menu</h2><MenuSearch value={value} onChange={setValue} /><Link to="/echo">Open test Echo</Link></main>
}
createRoot(document.querySelector('#voice-test-root')).render(<React.StrictMode><MemoryRouter initialEntries={['/menu']}><GlobalStateContext.Provider value={{ sessionId: 'isolated-voice-fixture', isLoggedIn: false, fetchFoodData: async () => {} }}><VoiceInputProvider><HandsFreeControl /><Link to="/menu" id="menu-link">Test menu</Link><Routes><Route path="/menu" element={<Search />} /><Route path="/echo" element={<EchoChatBox />} /></Routes></VoiceInputProvider></GlobalStateContext.Provider></MemoryRouter></React.StrictMode>)

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const until = async (fn, label) => {
  const start = Date.now()
  while (Date.now() - start < 5000) { if (fn()) return; await wait(20) }
  throw Error(`Timed out: ${label}`)
}
const check = (name, condition) => {
  results.push({ name, pass: Boolean(condition) })
  if (!condition) throw Error(`Failed: ${name}`)
}
const toggle = () => document.querySelector('.sv-hands-free button')
const finishReply = async () => {
  releaseReply()
  await until(() => spoken, 'spoken reply')
  check('Microphone paused during spoken reply', currentMic === null)
  const reply = spoken; spoken = null; reply.onend()
  await until(() => currentMic, 'wake listening resumes')
}
document.querySelector('#run').onclick = async () => {
  document.querySelector('#run').disabled = true
  try {
    check('No microphone before opt-in', instances.length === 0)
    toggle().click()
    await until(() => currentMic, 'microphone')
    currentMic.result('ordinary conversation about dinner')
    await wait(50)
    check('Ambient speech does not open chat or send a request', !document.querySelector('.sv-chat-box') && requests.length === 0)
    currentMic.result('Hey Echo, find pizza')
    await until(() => requests.length === 1, 'cross-page command')
    check('Cross-page wake request survives StrictMode mount and submits once', requests[0] === 'find pizza' && Boolean(document.querySelector('.sv-chat-box')))
    check('Microphone paused during request', currentMic === null)
    await finishReply()
    currentMic.result('Hey Echo')
    await until(() => document.querySelector('.sv-hands-free [role="status"]').textContent.includes('Listening to your request'), 'standalone wake')
    currentMic.result('show my cart')
    await until(() => requests.length === 2, 'second request')
    check('Standalone wake submits next utterance once', requests[1] === 'show my cart')
    await finishReply()
    currentMic.result('Hey Echo, find dosa')
    await until(() => requests.length === 3, 'third request')
    releaseReply()
    await until(() => spoken, 'third spoken reply')
    document.querySelector('.sv-chat-voice-controls button:last-child').click()
    await until(() => currentMic, 'resume after stop voice')
    check('Stop voice releases the microphone pause', !spoken)
    document.querySelector('#menu-link').click()
    await until(() => document.querySelector('.menu-search'), 'menu navigation')
    document.querySelector('.search-mic').click()
    await until(() => currentMic && !currentMic.continuous, 'manual microphone')
    currentMic.result('butter chicken')
    await until(() => document.querySelector('input[type="search"]').value === 'butter chicken', 'manual search')
    await until(() => currentMic?.continuous, 'wake resumes after manual input')
    check('Manual menu search shares microphone and restores wake listening', requests.length === 3)
    currentMic.end()
    await until(() => currentMic, 'automatic restart')
    check('Browser end automatically restarts listening', currentMic.continuous)
    toggle().click()
    await wait(500)
    check('Turn off stops audio and restarts', currentMic === null && toggle().getAttribute('aria-pressed') === 'false')
    toggle().click()
    await until(() => currentMic, 're-enable')
    currentMic.onerror({ error: 'not-allowed' })
    await wait(500)
    check('Permission denial shows recovery and does not loop', currentMic === null && document.querySelector('.sv-hands-free').textContent.includes('Allow microphone access'))
    check('No runtime errors or competing microphones', errors.length === 0)
  } catch (error) { errors.push(error.message) }
  document.querySelector('#results').textContent = JSON.stringify({ pass: errors.length === 0 && results.every(result => result.pass), results, requests, errors }, null, 2)
}

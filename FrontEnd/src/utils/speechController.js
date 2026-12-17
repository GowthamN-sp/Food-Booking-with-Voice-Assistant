export const initialVoiceState = {
  enabled: false, mode: 'idle', status: 'idle', transcript: '', error: '',
}

// Require a greeting, so mentioning Echo in ordinary conversation cannot submit a request.
export function extractWakeCommand(text) {
  const match = /\b(?:hey|hi|ok(?:ay)?)\s+echo\b[\s,.!?:;-]*/i.exec(text)
  return match ? text.slice(match.index + match[0].length).trim() : null
}

/** Owns the one browser microphone shared by wake listening and manual voice input. */
export class SpeechController {
  constructor({ getRecognition, onChange, onWake, onCommand, schedule = (fn, delay) => setTimeout(fn, delay), cancel = id => clearTimeout(id) }) {
    Object.assign(this, { getRecognition, onChange, onWake, onCommand, schedule, cancel })
    this.state = { ...initialVoiceState }
    this.language = 'en-IN'
    this.pauses = new Set()
    this.recognition = null
    this.manual = null
    this.awake = false
    this.failures = 0
  }

  update(patch) {
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
  }

  clearTimers() {
    this.cancel(this.restartTimer)
    this.cancel(this.commandTimer)
    this.restartTimer = this.commandTimer = null
  }

  halt() {
    this.clearTimers()
    const instance = this.recognition
    this.recognition = null
    if (instance) {
      instance.onstart = instance.onresult = instance.onerror = instance.onend = instance.onspeechend = null
      try { instance.abort() } catch { /* Already ended. */ }
    }
  }

  enable() {
    this.failures = 0
    this.awake = false
    this.update({ enabled: true, mode: this.pauses.size ? 'paused' : this.manual ? 'manual' : 'wake', error: '', transcript: '' })
    this.listen()
  }

  disable() {
    this.halt()
    this.awake = false
    this.manual?.onState('idle', '')
    this.manual = null
    this.pauses.delete('delivery')
    this.update({ ...initialVoiceState })
  }

  pause(reason) {
    this.pauses.add(reason)
    this.halt()
    this.awake = false
    this.manual?.onState('interrupted', '')
    this.manual = null
    this.update({ mode: this.state.enabled ? 'paused' : 'idle', status: 'idle', transcript: '' })
  }

  resume(reason) {
    this.pauses.delete(reason)
    if (this.recognition || this.restartTimer) return
    this.listenLater()
  }

  setLanguage(language) {
    if (this.language === language) return
    this.language = language
    if (this.state.enabled && !this.manual) { this.halt(); this.listenLater() }
  }

  startManual(owner, { language, onTranscript, onFinal, onState }) {
    const replacing = Boolean(this.recognition)
    this.halt()
    this.manual?.onState('interrupted', '')
    this.awake = false
    this.manual = { owner, language, onTranscript, onFinal, onState }
    this.failures = 0
    onState('starting', '')
    if (replacing) this.listenLater()
    else this.listen()
  }

  stopManual(owner) {
    if (this.manual?.owner !== owner) return
    this.halt()
    this.manual.onState('idle', '')
    this.manual = null
    this.listenLater()
  }

  cancelCommand() {
    if (!this.awake) return
    this.awake = false
    this.cancel(this.commandTimer)
    this.update({ mode: 'wake', status: this.recognition ? 'listening' : 'idle', transcript: '' })
  }

  listenLater(delay = 350) {
    this.cancel(this.restartTimer)
    this.restartTimer = null
    if (this.pauses.size || (!this.state.enabled && !this.manual)) return
    this.restartTimer = this.schedule(() => { this.restartTimer = null; this.listen() }, delay)
  }

  fail(message) {
    this.halt()
    this.manual?.onState('error', message)
    this.manual = null
    this.awake = false
    this.update({ enabled: false, mode: 'error', status: 'error', error: message, transcript: '' })
  }

  armCommandTimeout() {
    this.cancel(this.commandTimer)
    this.commandTimer = this.schedule(() => this.cancelCommand(), 12000)
  }

  deliver(text) {
    this.pause('delivery')
    this.onCommand(text.slice(0, 500))
  }

  listen() {
    if (this.recognition || this.pauses.size || (!this.state.enabled && !this.manual)) return
    const Recognition = this.getRecognition()
    if (!Recognition) { this.fail('Voice input is unavailable in this browser. Try Chrome, or type your request.'); return }
    let instance
    try { instance = new Recognition() } catch { this.fail('Could not open the microphone. Please try again.'); return }
    this.recognition = instance
    instance.lang = this.manual?.language || this.language
    instance.continuous = !this.manual
    instance.interimResults = true
    const seenFinals = new Set()
    const current = () => this.recognition === instance
    this.update({ mode: this.manual ? 'manual' : this.awake ? 'command' : 'wake', status: 'starting', error: '' })
    instance.onstart = () => {
      if (!current()) return
      this.manual?.onState('listening', '')
      this.update({ status: 'listening' })
      if (this.awake && !this.commandTimer) this.armCommandTimeout()
    }
    instance.onspeechend = () => {
      if (current() && this.manual) { this.manual.onState('transcribing', ''); this.update({ status: 'transcribing' }) }
    }
    instance.onresult = event => {
      if (!current()) return
      this.failures = 0
      if (this.manual) {
        const text = Array.from(event.results).map(entry => entry[0]?.transcript || '').join(' ').trim()
        if (text) this.manual.onTranscript(text)
        if (text && event.results[event.results.length - 1]?.isFinal) {
          const session = this.manual
          this.stopManual(session.owner)
          session.onFinal?.(text)
        }
        return
      }
      for (let index = event.resultIndex || 0; index < event.results.length; index++) {
        const result = event.results[index]
        const text = result[0]?.transcript?.trim() || ''
        if (result.isFinal && seenFinals.has(index)) continue
        if (this.awake && text) this.update({ transcript: text })
        if (!result.isFinal || seenFinals.has(index) || !text) continue
        seenFinals.add(index)
        const command = extractWakeCommand(text)
        if (this.awake) {
          const request = command ?? text
          if (request) { this.deliver(request); return }
          this.armCommandTimeout()
        } else if (command !== null) {
          this.awake = true
          this.update({ mode: 'command', transcript: command })
          this.onWake()
          if (command) { this.deliver(command); return }
          this.armCommandTimeout()
        }
      }
    }
    instance.onerror = event => {
      if (!current() || event.error === 'aborted') return
      if (event.error === 'no-speech' && !this.manual) return
      if (event.error === 'network' && !this.manual && ++this.failures <= 3) {
        this.halt()
        this.update({ status: 'starting', error: 'Voice connection interrupted. Reconnecting…' })
        this.listenLater(1000 * 2 ** (this.failures - 1))
        return
      }
      const message = event.error === 'no-speech' ? 'No speech detected. Try again, or type your request.'
        : event.error === 'network' ? 'Voice could not connect. Check your connection and enable hands-free again.'
          : event.error === 'language-not-supported' ? 'This voice language is unavailable. Choose another language or type your request.'
            : 'Microphone unavailable or permission denied. Allow microphone access in your browser, then try again.'
      if (this.manual && ['no-speech', 'network'].includes(event.error)) {
        const session = this.manual
        this.halt()
        this.manual = null
        session.onState('error', message)
        this.update({ mode: this.state.enabled ? 'wake' : 'idle', status: 'idle' })
        this.listenLater()
      } else this.fail(message)
    }
    instance.onend = () => {
      if (!current()) return
      this.recognition = null
      this.manual?.onState('idle', '')
      this.manual = null
      this.update({ status: 'idle', mode: this.state.enabled ? this.awake ? 'command' : 'wake' : 'idle' })
      this.listenLater()
    }
    try { instance.start() } catch { this.fail('Could not start the microphone. Please try again or type your request.') }
  }
}

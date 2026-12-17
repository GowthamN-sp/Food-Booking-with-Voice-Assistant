import test from 'node:test'
import assert from 'node:assert/strict'
import { SpeechController, extractWakeCommand } from '../src/utils/speechController.js'

function harness(supported = true) {
  const timers = new Map(), instances = [], commands = [], transcripts = [], states = []
  let nextTimer = 0, wakes = 0
  class Recognition {
    constructor() { instances.push(this); this.results = [] }
    start() { this.onstart?.() }
    abort() { this.aborted = true; this.onend?.() }
    result(text, final = true) {
      const entry = Object.assign([{ transcript: text }], { isFinal: final })
      const index = this.results.at(-1)?.isFinal === false ? this.results.length - 1 : this.results.length
      this.results[index] = entry
      this.onresult?.({ resultIndex: index, results: this.results })
    }
  }
  const controller = new SpeechController({
    getRecognition: () => supported ? Recognition : null,
    onChange: state => states.push(state),
    onWake: () => wakes++, onCommand: text => commands.push(text),
    schedule: (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, delay }); return id },
    cancel: id => timers.delete(id),
  })
  const runTimer = (delay = 350) => {
    const timer = [...timers].find(([, value]) => value.delay === delay)
    assert.ok(timer, `Expected timer with delay ${delay}`)
    timers.delete(timer[0]); timer[1].fn()
  }
  const manual = {
    language: 'en-IN', onTranscript: text => transcripts.push(text), onFinal: text => commands.push(text),
    onState: (status, error) => states.push({ status, error }),
  }
  return { controller, instances, commands, transcripts, states, timers, manual, runTimer, wakes: () => wakes }
}

test('wake phrase requires a greeting and preserves request text and languages', () => {
  assert.equal(extractWakeCommand('Hey Echo, find pizza'), 'find pizza')
  assert.equal(extractWakeCommand('OKAY ECHO! find a meal under 400'), 'find a meal under 400')
  assert.equal(extractWakeCommand('Hi Echo'), '')
  assert.equal(extractWakeCommand('hey echo, मुझे डोसा चाहिए'), 'मुझे डोसा चाहिए')
  for (const text of ['Echo find pizza', 'there is an echo', 'hey echolocation', 'pizza']) assert.equal(extractWakeCommand(text), null)
})

test('never listens before explicit enable and never publishes ambient speech', () => {
  const h = harness()
  h.controller.resume('hidden')
  assert.equal(h.instances.length, 0)
  h.controller.enable()
  h.instances[0].result('talking about dinner')
  assert.equal(h.instances[0].continuous, true)
  assert.equal(h.controller.state.transcript, '')
  assert.deepEqual(h.commands, [])
  assert.equal(h.wakes(), 0)
})

test('wake plus request delivers once, strips phrase, and pauses for chat handoff', () => {
  const h = harness()
  h.controller.enable()
  const instance = h.instances[0], stale = instance.onresult
  instance.result('Hey Echo, find pizza', false)
  assert.deepEqual(h.commands, [])
  instance.result('Hey Echo, find pizza')
  stale({ resultIndex: 0, results: instance.results })
  assert.deepEqual(h.commands, ['find pizza'])
  assert.equal(h.wakes(), 1)
  assert.equal(h.controller.state.mode, 'paused')
  assert.equal(h.timers.size, 0)
})

test('standalone wake accepts the next utterance and ignores repeated cumulative finals', () => {
  const h = harness()
  h.controller.enable()
  const instance = h.instances[0]
  instance.result('Hey Echo')
  instance.onresult({ resultIndex: 0, results: instance.results })
  assert.deepEqual(h.commands, [])
  assert.equal(h.controller.state.mode, 'command')
  instance.result('Show vegetarian dishes', false)
  assert.equal(h.controller.state.transcript, 'Show vegetarian dishes')
  instance.result('Show vegetarian dishes')
  assert.deepEqual(h.commands, ['Show vegetarian dishes'])
})

test('wake command expires after silence and needs another wake phrase', () => {
  const h = harness()
  h.controller.enable()
  h.instances[0].result('Hey Echo')
  h.runTimer(12000)
  assert.equal(h.controller.state.mode, 'wake')
  h.instances[0].result('Do not send this ambient conversation')
  assert.deepEqual(h.commands, [])
})

test('silence and browser end restart listening without another click', () => {
  const h = harness()
  h.controller.enable()
  h.instances[0].onerror({ error: 'no-speech' })
  h.instances[0].onend()
  h.runTimer()
  assert.equal(h.instances.length, 2)
  assert.equal(h.controller.state.enabled, true)
  h.instances[1].result('Hey Echo, show my cart')
  assert.deepEqual(h.commands, ['show my cart'])
})

test('thinking, speaking and hidden pauses all need to release before restarting', () => {
  const h = harness()
  h.controller.enable()
  const stale = h.instances[0].onresult
  h.controller.pause('echo')
  h.controller.pause('speaking')
  h.controller.pause('hidden')
  stale({ resultIndex: 0, results: [Object.assign([{ transcript: 'Hey Echo, add pizza' }], { isFinal: true })] })
  h.controller.resume('echo')
  h.controller.resume('speaking')
  assert.equal(h.timers.size, 0)
  assert.deepEqual(h.commands, [])
  h.controller.resume('hidden')
  h.runTimer()
  assert.equal(h.instances.length, 2)
  assert.equal(h.controller.state.mode, 'wake')
})

test('manual microphone takes over wake listening, delivers once, then restores wake mode', () => {
  const h = harness(), owner = Symbol()
  h.controller.enable()
  h.controller.startManual(owner, h.manual)
  assert.equal(h.instances[0].aborted, true)
  h.runTimer()
  assert.equal(h.instances[1].continuous, false)
  h.controller.stopManual(Symbol('different component'))
  assert.equal(h.instances[1].aborted, undefined)
  h.instances[1].result('pizza', false)
  h.instances[1].result('pizza')
  assert.deepEqual(h.transcripts, ['pizza', 'pizza'])
  assert.deepEqual(h.commands, ['pizza'])
  h.runTimer()
  assert.equal(h.instances[2].continuous, true)
})

test('manual no-speech retains hands-free and can recover without enabling again', () => {
  const h = harness()
  h.controller.enable()
  h.controller.startManual(Symbol(), h.manual)
  h.runTimer()
  h.instances[1].onerror({ error: 'no-speech' })
  assert.equal(h.controller.state.enabled, true)
  assert.ok(h.states.some(state => state.status === 'error' && /No speech/.test(state.error)))
  h.runTimer()
  assert.equal(h.controller.state.mode, 'wake')
})

test('permission denial stops retries and reports an actionable error', () => {
  const h = harness()
  h.controller.enable()
  const ended = h.instances[0].onend
  h.instances[0].onerror({ error: 'not-allowed' })
  ended()
  assert.equal(h.controller.state.enabled, false)
  assert.match(h.controller.state.error, /Allow microphone access/)
  assert.equal(h.timers.size, 0)
})

test('network retries back off and stop after three attempts', () => {
  const h = harness()
  h.controller.enable()
  for (const delay of [1000, 2000, 4000]) {
    h.instances.at(-1).onerror({ error: 'network' })
    h.runTimer(delay)
  }
  h.instances.at(-1).onerror({ error: 'network' })
  assert.equal(h.controller.state.enabled, false)
  assert.match(h.controller.state.error, /Check your connection/)
  assert.equal(h.timers.size, 0)
})

test('turning off aborts audio and cancels every automatic restart', () => {
  const h = harness()
  h.controller.enable()
  h.instances[0].onend()
  h.controller.disable()
  assert.equal(h.timers.size, 0)
  h.controller.resume('echo')
  assert.equal(h.timers.size, 0)
  assert.equal(h.controller.state.enabled, false)
})

test('manual input also works when hands-free is off', () => {
  const h = harness()
  h.controller.startManual(Symbol(), h.manual)
  h.instances[0].result('Find dosa')
  assert.deepEqual(h.commands, ['Find dosa'])
  assert.equal(h.controller.state.enabled, false)
  assert.equal(h.timers.size, 0)
})

test('unsupported browser falls back without retrying', () => {
  const h = harness(false)
  h.controller.enable()
  assert.equal(h.controller.state.enabled, false)
  assert.match(h.controller.state.error, /unavailable in this browser/)
  assert.equal(h.timers.size, 0)
})

test('a language change restarts recognition in the selected language', () => {
  const h = harness()
  h.controller.enable()
  h.controller.setLanguage('kn-IN')
  h.runTimer()
  assert.equal(h.instances[1].lang, 'kn-IN')
})

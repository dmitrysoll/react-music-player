import LocalAudioAdapter from '../../src/audio/LocalAudioAdapter'

describe('LocalAudioAdapter', () => {
  let audio
  let adapter

  beforeEach(() => {
    audio = document.createElement('audio')

    Object.defineProperty(audio, 'duration', {
      configurable: true,
      value: 180,
    })

    Object.defineProperty(audio, 'paused', {
      configurable: true,
      value: true,
    })

    audio.play = jest.fn().mockResolvedValue(undefined)
    audio.pause = jest.fn()

    adapter = new LocalAudioAdapter(audio)
  })

  afterEach(() => {
    adapter.destroy()
  })

  it('requires an audio element', () => {
    expect(() => new LocalAudioAdapter()).toThrow()
  })

  it('plays audio', async () => {
    await adapter.play()
    expect(audio.play).toHaveBeenCalledTimes(1)
  })

  it('pauses audio', () => {
    adapter.pause()
    expect(audio.pause).toHaveBeenCalledTimes(1)
  })

  it('seeks to a position', () => {
    adapter.seek(45)
    expect(audio.currentTime).toBe(45)
  })

  it('prevents negative playback positions', () => {
    adapter.seek(-10)
    expect(audio.currentTime).toBe(0)
  })

  it('limits position to track duration', () => {
    adapter.seek(300)
    expect(audio.currentTime).toBe(180)
  })

  it('rejects invalid positions', () => {
    expect(() => adapter.seek(NaN)).toThrow()
  })

  it('sets audio volume', () => {
    adapter.setVolume(0.5)
    expect(audio.volume).toBe(0.5)
  })

  it('limits maximum volume', () => {
    adapter.setVolume(2)
    expect(audio.volume).toBe(1)
  })

  it('limits minimum volume', () => {
    adapter.setVolume(-1)
    expect(audio.volume).toBe(0)
  })

  it('rejects invalid volume', () => {
    expect(() => adapter.setVolume(NaN)).toThrow()
  })

  it('returns playback state', () => {
    audio.currentTime = 25
    audio.volume = 0.7

    expect(adapter.getState()).toEqual({
      playing: false,
      position: 25,
      duration: 180,
      gain: 0.7,
    })
  })

  it('reports active playback', () => {
    Object.defineProperty(audio, 'paused', {
      configurable: true,
      value: false,
    })

    expect(adapter.getState().playing).toBe(true)
  })

  it('notifies subscribers about audio events', () => {
    const listener = jest.fn()

    adapter.subscribe(listener)

    audio.currentTime = 30
    audio.dispatchEvent(new Event('timeupdate'))

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ position: 30 }),
      'timeupdate',
    )
  })

  it('removes individual subscriptions', () => {
    const listener = jest.fn()
    const unsubscribe = adapter.subscribe(listener)

    unsubscribe()

    audio.dispatchEvent(new Event('timeupdate'))

    expect(listener).not.toHaveBeenCalled()
  })

  it('removes all subscriptions on destroy', () => {
    const first = jest.fn()
    const second = jest.fn()

    adapter.subscribe(first)
    adapter.subscribe(second)

    adapter.destroy()

    audio.dispatchEvent(new Event('timeupdate'))

    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    expect(adapter.subscriptions.size).toBe(0)
  })

  it('does not pause playback on destroy', () => {
    adapter.destroy()

    expect(audio.pause).not.toHaveBeenCalled()
  })

  it('supports repeated cleanup', () => {
    adapter.subscribe(jest.fn())

    adapter.destroy()
    adapter.destroy()

    expect(adapter.subscriptions.size).toBe(0)
  })
})

describe('LocalAudioAdapter event binding', () => {
  let audio
  let adapter

  beforeEach(() => {
    audio = document.createElement('audio')
    adapter = new LocalAudioAdapter(audio)
  })

  afterEach(() => {
    adapter.destroy()
  })

  it('binds native audio events', () => {
    const handler = jest.fn()
    adapter.bindEvents({ play: handler })
    audio.dispatchEvent(new Event('play'))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('preserves the original event object', () => {
    const handler = jest.fn()
    const event = new Event('error')
    adapter.bindEvents({ error: handler })
    audio.dispatchEvent(event)
    expect(handler).toHaveBeenCalledWith(event)
  })

  it('does not duplicate identical event handlers', () => {
    const handler = jest.fn()
    adapter.bindEvents({ play: handler })
    adapter.bindEvents({ play: handler })
    audio.dispatchEvent(new Event('play'))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('supports once for the play event', () => {
    const handler = jest.fn()
    adapter.bindEvents({ play: handler }, true)
    audio.dispatchEvent(new Event('play'))
    audio.dispatchEvent(new Event('play'))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('keeps other events active when once is enabled', () => {
    const handler = jest.fn()
    adapter.bindEvents({ pause: handler }, true)
    audio.dispatchEvent(new Event('pause'))
    audio.dispatchEvent(new Event('pause'))
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('removes registered event handlers', () => {
    const handler = jest.fn()
    adapter.bindEvents({ timeupdate: handler })
    adapter.unbindEvents({ timeupdate: handler })
    audio.dispatchEvent(new Event('timeupdate'))
    expect(handler).not.toHaveBeenCalled()
  })

  it('supports binding again after unbinding', () => {
    const handler = jest.fn()
    adapter.bindEvents({ play: handler })
    adapter.unbindEvents({ play: handler })
    adapter.bindEvents({ play: handler })
    audio.dispatchEvent(new Event('play'))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('removes all event handlers on destroy', () => {
    const play = jest.fn()
    const pause = jest.fn()
    adapter.bindEvents({ play, pause })
    adapter.destroy()
    audio.dispatchEvent(new Event('play'))
    audio.dispatchEvent(new Event('pause'))
    expect(play).not.toHaveBeenCalled()
    expect(pause).not.toHaveBeenCalled()
  })
})

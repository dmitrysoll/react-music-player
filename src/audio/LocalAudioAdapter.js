export default class LocalAudioAdapter {
  constructor(audio) {
    if (!audio) {
      throw new Error('Audio element is required')
    }

    this.audio = audio
    this.subscriptions = new Set()
    this.eventBindings = new Map()
  }

  play() {
    return this.audio.play()
  }

  pause() {
    this.audio.pause()
  }

  seek(seconds) {
    if (!Number.isFinite(seconds)) {
      throw new Error('Invalid playback position')
    }

    const { duration } = this.audio

    this.audio.currentTime = Number.isFinite(duration)
      ? Math.min(duration, Math.max(0, seconds))
      : Math.max(0, seconds)
  }

  setVolume(gain) {
    if (!Number.isFinite(gain)) {
      throw new Error('Invalid volume')
    }

    this.audio.volume = Math.max(0, Math.min(1, gain))
  }

  getState() {
    return {
      playing: !this.audio.paused,
      position: this.audio.currentTime,
      duration: this.audio.duration || 0,
      gain: this.audio.volume,
    }
  }

  bindEvents(events, once = false) {
    Object.entries(events).forEach(([name, handler]) => {
      if (!this.eventBindings.has(name)) {
        this.eventBindings.set(name, new Set())
      }

      this.audio.addEventListener(name, handler, {
        once: !!(once && name === 'play'),
      })

      this.eventBindings.get(name).add(handler)
    })
  }

  unbindEvents(events) {
    Object.entries(events).forEach(([name, handler]) => {
      this.audio.removeEventListener(name, handler)

      const handlers = this.eventBindings.get(name)

      if (handlers) {
        handlers.delete(handler)

        if (!handlers.size) {
          this.eventBindings.delete(name)
        }
      }
    })
  }

  subscribe(listener) {
    const events = [
      'play',
      'pause',
      'timeupdate',
      'volumechange',
      'durationchange',
      'ended',
      'error',
    ]

    const handler = (event) => {
      listener(this.getState(), event.type)
    }

    events.forEach((event) => {
      this.audio.addEventListener(event, handler)
    })

    const unsubscribe = () => {
      events.forEach((event) => {
        this.audio.removeEventListener(event, handler)
      })

      this.subscriptions.delete(unsubscribe)
    }

    this.subscriptions.add(unsubscribe)

    return unsubscribe
  }

  destroy() {
    this.eventBindings.forEach((handlers, name) => {
      handlers.forEach((handler) => {
        this.audio.removeEventListener(name, handler)
      })
    })

    this.eventBindings.clear()

    this.subscriptions.forEach((unsubscribe) => {
      unsubscribe()
    })
  }
}

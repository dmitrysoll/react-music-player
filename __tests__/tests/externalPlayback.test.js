import React from 'react'
import { mount } from 'enzyme'
import ReactJkMusicPlayer from '../../src'

describe('External playback', () => {
  let adapter
  let snapshot
  let listener
  let unsubscribe
  let wrapper
  let player
  let onError

  beforeEach(() => {
    snapshot = {
      playing: true,
      position: 25,
      duration: 180,
      gain: 0.64,
      currentIndex: 0,
      entry: [],
    }

    unsubscribe = jest.fn()
    onError = jest.fn()

    adapter = {
      getState: jest.fn(() => snapshot),
      subscribe: jest.fn((callback) => {
        listener = callback
        return unsubscribe
      }),
      play: jest.fn(),
      pause: jest.fn(),
      togglePlay: jest.fn(),
      playNext: jest.fn(),
      playPrev: jest.fn(),
      playByIndex: jest.fn(),
      seek: jest.fn(),
      setVolume: jest.fn(),
    }

    wrapper = mount(
      <ReactJkMusicPlayer
        audioLists={[]}
        externalPlayback={adapter}
        onExternalPlaybackError={onError}
      />,
    )

    player = wrapper.instance()
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
      wrapper = null
    }
  })

  it('does not render a local audio element', () => {
    expect(wrapper.find('audio').length).toBe(0)
  })

  it('reads initial server playback state', () => {
    expect(adapter.getState).toHaveBeenCalled()
    expect(player.state.playing).toBe(true)
    expect(player.state.currentTime).toBe(25)
    expect(player.audioDuration).toBe(180)
  })

  it('subscribes to server playback updates', () => {
    expect(adapter.subscribe).toHaveBeenCalledTimes(1)
  })

  it('updates playback state from server', () => {
    listener(
      {
        ...snapshot,
        playing: false,
        position: 48,
        duration: 240,
        currentIndex: 1,
      },
      'statuschange',
    )

    expect(player.state.playing).toBe(false)
    expect(player.state.currentTime).toBe(48)
    expect(player.state.playIndex).toBe(1)
    expect(player.audioDuration).toBe(240)
  })

  it('routes play and pause to external adapter', async () => {
    await player.onTogglePlay()
    expect(adapter.togglePlay).toHaveBeenCalledTimes(1)
  })

  it('routes next track to external adapter', async () => {
    await player.onPlayNextAudio()
    expect(adapter.playNext).toHaveBeenCalledTimes(1)
  })

  it('routes previous track to external adapter', async () => {
    await player.onPlayPrevAudio()
    expect(adapter.playPrev).toHaveBeenCalledTimes(1)
  })

  it('routes volume to external adapter', async () => {
    await player.setAudioVolume(0.5)
    expect(adapter.setVolume).toHaveBeenCalledWith(
      player.getListeningVolume(0.5),
    )
  })

  it('reports external command errors', async () => {
    const error = new Error('Server unavailable')
    adapter.togglePlay.mockRejectedValueOnce(error)

    await player.onTogglePlay()

    expect(onError).toHaveBeenCalledWith(error)
  })

  it('reports external playback errors', () => {
    adapter.lastError = new Error('Connection lost')

    listener(snapshot, 'error')

    expect(onError).toHaveBeenCalledWith(adapter.lastError)
  })

  it('unsubscribes without stopping server playback', () => {
    wrapper.unmount()
    wrapper = null

    expect(unsubscribe).toHaveBeenCalledTimes(1)
    expect(adapter.pause).not.toHaveBeenCalled()
  })
})

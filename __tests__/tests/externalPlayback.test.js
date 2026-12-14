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
      removeTrack: jest.fn(),
      clearQueue: jest.fn(),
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

describe('External playback metadata', () => {
  let snapshot
  let listener
  let wrapper
  let player

  const tracks = [
    {
      uuid: 'queue-1',
      trackId: 'track-1',
      name: 'First It Giveth',
      singer: 'Queens of the Stone Age',
      cover: '/cover/album-1',
      musicSrc: jest.fn(),
      song: {
        id: 'track-1',
        album: 'Songs for the Deaf',
      },
    },
    {
      uuid: 'queue-2',
      trackId: 'track-2',
      name: 'Battery Acid',
      singer: 'Queens of the Stone Age',
      cover: '/cover/album-2',
      musicSrc: jest.fn(),
      song: {
        id: 'track-2',
        album: 'Era Vulgaris',
      },
    },
  ]

  beforeEach(() => {
    snapshot = {
      playing: true,
      position: 25,
      duration: 198,
      gain: 0.64,
      currentIndex: 0,
    }

    const adapter = {
      getState: () => snapshot,
      subscribe: (callback) => {
        listener = callback
        return jest.fn()
      },
      play: jest.fn(),
      pause: jest.fn(),
      togglePlay: jest.fn(),
      playNext: jest.fn(),
      playPrev: jest.fn(),
      playByIndex: jest.fn(),
      seek: jest.fn(),
      setVolume: jest.fn(),
      removeTrack: jest.fn(),
      clearQueue: jest.fn(),
    }

    wrapper = mount(
      <ReactJkMusicPlayer audioLists={tracks} externalPlayback={adapter} />,
    )

    player = wrapper.instance()
  })

  afterEach(() => wrapper.unmount())

  const update = (changes) => {
    snapshot = { ...snapshot, ...changes }
    listener(snapshot, 'statuschange')
  }

  it('displays track title', () => {
    expect(player.state.name).toBe('First It Giveth')
  })

  it('displays artist', () => {
    expect(player.state.singer).toBe('Queens of the Stone Age')
  })

  it('displays cover', () => {
    expect(player.state.cover).toBe('/cover/album-1')
  })

  it('preserves song metadata', () => {
    expect(player.getBaseAudioInfo().song).toEqual(tracks[0].song)
  })

  it('updates metadata on automatic track change', () => {
    update({ currentIndex: 1, position: 0, duration: 246 })

    expect(player.state.name).toBe('Battery Acid')
    expect(player.state.cover).toBe('/cover/album-2')
    expect(player.state.playId).toBe('queue-2')
    expect(player.getBaseAudioInfo().song.album).toBe('Era Vulgaris')
    expect(player.audioDuration).toBe(246)
  })

  it('returns current track ID and position', () => {
    expect(player.getBaseAudioInfo().trackId).toBe('track-1')
    expect(player.getBaseAudioInfo().currentTime).toBe(25)
  })

  it('does not request local audio streams', () => {
    update({ currentIndex: 1 })

    expect(tracks[0].musicSrc).not.toHaveBeenCalled()
    expect(tracks[1].musicSrc).not.toHaveBeenCalled()
    expect(wrapper.find('audio').length).toBe(0)
  })

  it('clears metadata when queue is inactive', () => {
    update({
      currentIndex: -1,
      playing: false,
      position: 0,
      duration: 0,
    })

    expect(player.state.name).toBe('')
    expect(player.state.cover).toBe('')
    expect(player.state.canPlay).toBe(false)
  })

  it('preserves queue item identity', () => {
    update({ currentIndex: 1 })

    expect(player.state.playId).toBe('queue-2')
    expect(player.getBaseAudioInfo().uuid).toBe('queue-2')
  })

  it('removes a track through the external adapter', async () => {
    const adapter = player.props.externalPlayback
    const event = { stopPropagation: jest.fn() }

    await player.onDeleteAudioLists('queue-2')(event)

    expect(event.stopPropagation).toHaveBeenCalled()
    expect(adapter.removeTrack).toHaveBeenCalledWith(1)
    expect(player.state.audioLists.length).toBe(2)
    expect(adapter.playByIndex).not.toHaveBeenCalled()
  })

  it('ignores removal of unknown queue items', async () => {
    const adapter = player.props.externalPlayback

    await player.onDeleteAudioLists('unknown')({
      stopPropagation: jest.fn(),
    })

    expect(adapter.removeTrack).not.toHaveBeenCalled()
  })

  it('clears the queue through the external adapter', async () => {
    const adapter = player.props.externalPlayback

    await player.clearAudioLists()

    expect(adapter.clearQueue).toHaveBeenCalledTimes(1)
    expect(player.state.audioLists.length).toBe(2)
    expect(adapter.pause).not.toHaveBeenCalled()
  })

  it('routes the delete-all button to the external adapter', async () => {
    const adapter = player.props.externalPlayback

    await player.onDeleteAudioLists()({
      stopPropagation: jest.fn(),
    })

    expect(adapter.clearQueue).toHaveBeenCalledTimes(1)
  })

  it('synchronizes the queue when server props change', () => {
    snapshot = {
      ...snapshot,
      currentIndex: 0,
    }

    wrapper.setProps({
      audioLists: [tracks[1]],
    })

    expect(player.state.audioLists.length).toBe(1)
    expect(player.state.playId).toBe('queue-2')
    expect(player.state.name).toBe('Battery Acid')
  })

  it('synchronizes an empty server queue', () => {
    snapshot = {
      ...snapshot,
      currentIndex: -1,
      playing: false,
      position: 0,
      duration: 0,
    }

    wrapper.setProps({ audioLists: [] })

    expect(player.state.audioLists.length).toBe(0)
    expect(player.state.playing).toBe(false)
    expect(player.state.name).toBe('')
    expect(player.state.canPlay).toBe(false)
  })

  it('selects another track on the server', async () => {
    const adapter = player.props.externalPlayback

    await player.audioListsPlay('queue-2')

    expect(adapter.playByIndex).toHaveBeenCalledWith(1, 0)
    expect(adapter.togglePlay).not.toHaveBeenCalled()
  })

  it('toggles playback when selecting the current track', async () => {
    const adapter = player.props.externalPlayback

    await player.audioListsPlay('queue-1')

    expect(adapter.togglePlay).toHaveBeenCalledTimes(1)
    expect(adapter.playByIndex).not.toHaveBeenCalled()
  })

  it('ignores unknown queue items', async () => {
    const adapter = player.props.externalPlayback

    await player.audioListsPlay('unknown-track')

    expect(adapter.playByIndex).not.toHaveBeenCalled()
    expect(adapter.togglePlay).not.toHaveBeenCalled()
  })

  it('restarts current track when ignore is enabled', async () => {
    const adapter = player.props.externalPlayback

    await player.audioListsPlay('queue-1', true)

    expect(adapter.playByIndex).toHaveBeenCalledWith(0, 0)
    expect(adapter.togglePlay).not.toHaveBeenCalled()
  })

  it('waits for server confirmation before changing track', async () => {
    await player.audioListsPlay('queue-2')

    expect(player.state.playIndex).toBe(0)

    update({ currentIndex: 1, position: 0 })

    expect(player.state.playIndex).toBe(1)
    expect(player.state.name).toBe('Battery Acid')
  })
})

import ReactJkMusicPlayer from '../../src'

describe('Suspend autoplay', () => {
  const createPlayer = (suspendAutoplay) => {
    const player = new ReactJkMusicPlayer({
      ...ReactJkMusicPlayer.defaultProps,
      autoPlay: true,
      suspendAutoplay,
    })

    player.state = {
      ...player.state,
      canPlay: true,
      isInitAutoPlay: true,
      isAutoPlayWhenUserClicked: true,
    }

    return player
  }

  it('blocks automatic playback during transfer', () => {
    const player = createPlayer(true)

    expect(player.isAudioCanPlay).toBe(false)
  })

  it('preserves normal autoplay when not suspended', () => {
    const player = createPlayer(false)

    expect(player.isAudioCanPlay).toBe(true)
  })

  it('blocks the internal play method', () => {
    const player = createPlayer(true)

    player.getLocalAudioAdapter = jest.fn()

    player.play()

    expect(player.getLocalAudioAdapter).not.toHaveBeenCalled()
  })

  it('blocks mobile autoplay', () => {
    const player = createPlayer(true)

    player.audio = { load: jest.fn() }
    player.play = jest.fn()

    player.mockAutoPlayForMobile()

    expect(player.audio.load).not.toHaveBeenCalled()
    expect(player.play).not.toHaveBeenCalled()
  })

  it('restores autoplay after releasing the guard', () => {
    const player = createPlayer(true)

    player.props = {
      ...player.props,
      suspendAutoplay: false,
    }

    expect(player.isAudioCanPlay).toBe(true)
  })
})

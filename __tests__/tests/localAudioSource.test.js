import React from 'react'
import { mount } from 'enzyme'
import { act } from 'react-dom/test-utils'
import ReactJkMusicPlayer from '../../src'

describe('Local audio source and playback transfer', () => {
  let wrapper

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
      wrapper = null
    }
  })

  it('omits the audio source for an empty queue', () => {
    wrapper = mount(<ReactJkMusicPlayer audioLists={[]} />)

    const audio = wrapper.find('audio').getDOMNode()

    expect(audio.hasAttribute('src')).toBe(false)
  })

  it('sets the audio source only when the stream URL is ready', async () => {
    let resolveUrl

    const url = new Promise((resolve) => {
      resolveUrl = resolve
    })

    wrapper = mount(
      <ReactJkMusicPlayer
        audioLists={[{ name: 'Track', musicSrc: () => url }]}
      />,
    )

    const audio = wrapper.find('audio').getDOMNode()

    expect(audio.hasAttribute('src')).toBe(false)

    await act(async () => {
      resolveUrl('/rest/stream?id=1')
      await url
    })

    wrapper.update()

    expect(audio.getAttribute('src')).toBe('/rest/stream?id=1')
  })

  it.each([
    [false, true, 'Click to pause'],
    [true, false, 'Click to play'],
  ])(
    'reflects transferred audio state when paused=%s',
    (paused, playing, title) => {
      wrapper = mount(
        <ReactJkMusicPlayer
          mode="full"
          locale="en_US"
          autoPlay={false}
          suspendAutoplay
          audioLists={[{ name: 'Transferred track', musicSrc: '/stream' }]}
        />,
      )

      const audio = wrapper.find('audio').getDOMNode()

      Object.defineProperties(audio, {
        paused: {
          configurable: true,
          get: () => paused,
        },
        networkState: {
          configurable: true,
          value: 1,
        },
      })

      act(() => {
        if (!paused) {
          audio.dispatchEvent(new Event('play'))
        }

        audio.dispatchEvent(new Event('canplay'))
      })

      wrapper.update()

      expect(wrapper.state('playing')).toBe(playing)

      expect(wrapper.find('.play-btn').first().prop('title')).toBe(title)
    },
  )
})

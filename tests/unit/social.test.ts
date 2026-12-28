import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bus } from '../../src/game/bus'
import { ASK, GAME_URL, installAsk, reviewUrl, shareGame, shouldAsk } from '../../src/game/social'

let off = () => {}
beforeEach(() => { localStorage.clear(); off = installAsk() })
afterEach(() => { off(); vi.stubGlobal('navigator', {}) })
const play = () => { bus.emit('ended', { won: false }); return shouldAsk() }

describe('asking for a share or a review', () => {
  it('waits for a few runs, then leaves plenty of room', () => {
    const asked = Array.from({ length: ASK.first + ASK.again }, play).flatMap((a, i) => (a ? [i + 1] : []))
    expect(asked).toEqual([ASK.first, ASK.first + ASK.again])
  })
  it('stops for good after sharing', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share })
    await shareGame()
    expect(share.mock.calls[0][0].url).toBe(GAME_URL)
    expect(Array.from({ length: 40 }, play)).not.toContain(true)
  })
  it('copies the link where there is no share sheet, and still helps if that fails', async () => {
    const notes: string[] = []
    const stop = bus.on('notice', (n) => notes.push(n.title))
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await shareGame()
    vi.stubGlobal('navigator', {})
    await shareGame()
    stop()
    expect(writeText.mock.calls[0][0]).toContain(GAME_URL)
    expect(notes).toEqual(['Link copied!', 'Share this link'])
  })
  it('puts only the stars and the words into a review', () => {
    const u = new URL(reviewUrl(4, ' Fun & fast '))
    expect(Object.fromEntries(u.searchParams)).toEqual({ title: 'Review: ★★★★☆', body: '★★★★☆\n\nFun & fast' })
  })
})

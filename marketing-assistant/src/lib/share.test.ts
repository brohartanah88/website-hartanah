import { describe, expect, it } from 'vitest'
import { shareableFile } from './store'

const blob = new Blob(['x'])

describe('shareableFile', () => {
  it('keeps names Android already accepts', () => {
    expect(shareableFile(blob, 'rumah.jpg', 'image/jpeg', 0).name).toBe('rumah.jpg')
    expect(shareableFile(blob, 'tour.mp4', 'video/mp4', 0).name).toBe('tour.mp4')
  })
  it('adds an extension when the picker gave none', () => {
    expect(shareableFile(blob, '1000756721', 'video/mp4', 0).name).toBe('1000756721.mp4')
    expect(shareableFile(blob, '', 'image/png', 2).name).toBe('media-3.png')
  })
  it('relabels MOV and HEIC so the share sheet accepts them', () => {
    const mov = shareableFile(blob, 'clip.MOV', 'video/quicktime', 0)
    expect(mov.name).toBe('clip.mp4')
    expect(mov.type).toBe('video/mp4')
    expect(shareableFile(blob, 'IMG_1.heic', 'image/heic', 0).name).toBe('IMG_1.jpg')
  })
})

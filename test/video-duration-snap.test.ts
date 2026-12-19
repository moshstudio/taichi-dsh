import { describe, expect, it } from 'vitest'
import {
  defaultSecondsOf,
  describePublishedVideoModel,
  describeVideoModel,
  durationsOf,
  snapToFamilySeconds,
} from '../packages/dsh-taichi-image-generation/src/video-model-catalog.ts'

describe('snapToFamilySeconds', () => {
  it('snaps veo off-tier and omitted default to 8', () => {
    const veo = describeVideoModel('veo')
    expect(durationsOf(veo)).toEqual([8])
    expect(snapToFamilySeconds(5, veo)).toBe(8)
    expect(snapToFamilySeconds(durationsOf(veo)[0]!, veo)).toBe(8)
  })

  it('snaps grok 5 up to 10', () => {
    const grok = describeVideoModel('grok')
    expect(snapToFamilySeconds(5, grok)).toBe(10)
  })

  it('snaps muse-video 7 down to 5 and keeps 10', () => {
    const muse = describeVideoModel('muse-video')
    expect(snapToFamilySeconds(7, muse)).toBe(5)
    expect(snapToFamilySeconds(10, muse)).toBe(10)
  })

  it('prefers not widening when a shorter-or-equal tier exists', () => {
    const muse = describeVideoModel('muse-video')
    expect(snapToFamilySeconds(7, muse)).toBe(5)
    expect(snapToFamilySeconds(7, muse)).not.toBe(10)
  })
})

describe('describePublishedVideoModel', () => {
  const catalog = [
    {
      id: 'grok',
      name: 'Grok',
      max_reference_images: 1,
      default_duration: 10,
      duration_options: [6, 10],
      sizes: [
        { ratio: '16:9', name: '横屏' },
        { ratio: '9:16', name: '竖屏' },
        { ratio: '3:2', name: '横屏' },
        { ratio: '2:3', name: '竖屏' },
        { ratio: '1:1', name: '方形' },
      ],
    },
    {
      id: 'muse-video',
      name: 'Muse',
      max_reference_images: 2,
      default_duration: 5,
      duration_options: [5, 6, 7, 8, 9, 10, 15, 20, 30],
      sizes: [
        { ratio: '16:9', name: '横屏' },
        { ratio: '9:16', name: '竖屏' },
      ],
    },
    {
      id: 'brand-new-video',
      name: '新模型',
      max_reference_images: 3,
      duration_options: [4, 8],
      sizes: [{ ratio: '21:9', name: '宽屏' }],
    },
  ]

  it('uses gateway durations, ratios and default length for grok', () => {
    const grok = describePublishedVideoModel('grok', catalog)
    expect(durationsOf(grok)).toEqual([6, 10])
    expect(grok.aspectRatios).toEqual(['16:9', '9:16', '3:2', '2:3', '1:1'])
    expect(grok.maxReferenceImages).toBe(1)
    expect(defaultSecondsOf(grok)).toBe(10)
    expect(snapToFamilySeconds(5, grok)).toBe(6)
    expect(snapToFamilySeconds(15, grok)).toBe(10)
  })

  it('uses gateway durations and drops unsupported muse ratios', () => {
    const muse = describePublishedVideoModel('Muse', catalog)
    expect(durationsOf(muse)).toEqual([5, 6, 7, 8, 9, 10, 15, 20, 30])
    expect(muse.aspectRatios).toEqual(['16:9', '9:16'])
    expect(muse.maxReferenceImages).toBe(2)
    expect(snapToFamilySeconds(7, muse)).toBe(7)
  })

  it('treats a catalog-only id as generatable', () => {
    const entry = describePublishedVideoModel('brand-new-video', catalog)
    expect(entry.known).toBe(true)
    expect(entry.family).not.toBe('unknown')
    expect(durationsOf(entry)).toEqual([4, 8])
    expect(entry.aspectRatios).toEqual(['21:9'])
  })
})
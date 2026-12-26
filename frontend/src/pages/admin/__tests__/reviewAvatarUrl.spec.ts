import { describe, expect, it } from 'vitest'
import { reviewAvatarUrl } from '../reviewAvatarUrl'

describe('资料审核头像地址', () => {
  it.each(['www.gccsmile.com', 'cdn.gdyidao.cn'])('转换 %s 并保留完整路径', host => {
    const path = '/avatars/旧 头像%20a.webp?v=2#preview'
    expect(reviewAvatarUrl('https://' + host + path)).toBe('https://assets.gdyidao.cn' + path)
  })

  it.each([
    'https://cdn.gdyidao.cn/featured/banner.webp',
    'https://cdn.gdyidao.cn.example.com/avatars/a.webp',
    'https://assets.gdyidao.cn/avatars/a.webp',
    '/avatars/a.webp'
  ])('保留其他地址 %s', url => {
    expect(reviewAvatarUrl(url)).toBe(url)
  })

  it('无头像时不发请求', () => {
    expect(reviewAvatarUrl('')).toBeUndefined()
    expect(reviewAvatarUrl(null)).toBeUndefined()
  })
})

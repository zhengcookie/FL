export function reviewAvatarUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  return value.replace(
    /^https:\/\/(?:www\.gccsmile\.com|cdn\.gdyidao\.cn)\/avatars\//i,
    'https://assets.gdyidao.cn/avatars/'
  )
}

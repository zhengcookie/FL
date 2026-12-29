import { unwrappedRequest } from './request'
import type { FeaturedContentDetailDTO } from './generated/featured'

export const featuredApi = {
  /** 内容精选详情（公开端点；默认计数阅读量，传 no_view=1 时不计数） */
  getDetail(id: number, params?: { no_view?: string }) {
    return unwrappedRequest.get<FeaturedContentDetailDTO>(`/featured-content/${id}`, { params })
  }
}

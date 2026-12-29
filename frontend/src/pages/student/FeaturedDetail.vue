<template>
  <div class="mx-auto w-full max-w-[960px]">
    <div class="mb-3">
      <UiIconButton icon="arrow-left" label="返回" size="sm" variant="text" @click="goBack" />
    </div>

    <UiAsyncSection
      :error="loadError"
      :loading="firstLoading"
      :empty="isEmpty"
      :retrying="retrying"
      error-title="内容加载失败"
      @retry="retry"
    >
      <template #skeleton>
        <UiSkeleton variant="card" :count="1"  />
      </template>
      <template v-if="detail">
      <h1 class="text-2xl leading-[1.4] text-ink">{{ detail.title }}</h1>
      <div class="mt-2 flex items-center gap-2.5 text-sm text-ink-3">
        <UiTag tone="primary" size="small">{{ detail.category_label }}</UiTag>
        <span v-if="detail.source">{{ detail.source }}</span>
        <span>{{ publishedText }}</span>
      </div>
      <img v-if="detail.cover_image" :src="detail.cover_image" alt="" class="mt-4 w-full rounded-card" />

      <!--
        正文按形态分叉（2026-11）：markdown 走发布端渲染（可信面，ADR-0046 subset=featured）；
        docx 走 docx-preview 直接渲染原始 Word —— 它不经 Markdown，故不参与子集判定。
      -->
      <DocxDocument
        v-if="isDocx"
        :src="detail.docx_url"
        class="mt-4 rounded-card border border-line bg-panel p-5 "
      />
      <PublishMarkdown
        v-else
        :content="detail.content"
        subset="featured"
        class="mt-4 rounded-card border border-line bg-panel p-5 "
      />

      <section v-if="detail.related.length > 0" class="mt-4 rounded-card border border-line bg-panel p-5 ">
        <h2 class="mb-2 text-base font-semibold text-ink">相关阅读</h2>
        <button
          v-for="rel in detail.related"
          :key="rel.content_id"
          type="button"
          class="block w-full cursor-pointer rounded-ctl border-0 bg-transparent px-2 py-2 text-left text-sm text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-500"
          @click="open(rel.content_id)"
        >{{ rel.title }}</button>
      </section>

      <div class="mt-4 flex justify-between gap-3">
        <UiButton v-if="detail.prev.content_id > 0" variant="ghost" @click="open(detail.prev.content_id)">
          上一篇：{{ detail.prev.title }}
        </UiButton>
        <UiButton v-if="detail.next.content_id > 0" variant="ghost" @click="open(detail.next.content_id)">
          下一篇：{{ detail.next.title }}
        </UiButton>
      </div>
      </template>
    </UiAsyncSection>
  </div>
</template>

<script setup lang="ts">
// 内容精选详情（ADR-0049 决策 4）：搜索结果与收藏页的「内容精选」落点，
// 自包含在训练域内 —— 不把学员带去官网门户（独立仓，且会离开工作区）。
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { href } from '@/config/pages'
import { featuredApi } from '@/api/featured'
import type { FeaturedContentDetailDTO } from '@/api/generated/featured'
import { useAsyncPage } from '@/composables/useAsyncPage'
import PublishMarkdown from '@/components/render/PublishMarkdown.vue'
import DocxDocument from '@/components/render/DocxDocument.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiTag from '@/components/ui/UiTag.vue'
import UiAsyncSection from '@/components/ui/UiAsyncSection.vue'
import UiSkeleton from '@/components/ui/UiSkeleton.vue'

const route = useRoute()
const router = useRouter()

const detail = ref<FeaturedContentDetailDTO | null>(null)

// 404（内容已下架）= 空态、其余 = 错误态 + retry；判据收在 useAsyncPage（#1101）
const { firstLoading, loadError, retrying, isEmpty, retry, run } = useAsyncPage(
  async () => {
    const id = Number(route.params.id)
    if (!id) return null
    return await featuredApi.getDetail(id)
  },
  {
    itemsRef: detail,
    // 写回槽（ADR-0069 决策 1）：无 id（路由异常）时 loader 回 null，不写回、保持原判据
    apply: (res) => {
      if (!res) return
      detail.value = res
    }
  }
)

const publishedText = computed(() => ((detail.value?.published_at ?? detail.value?.created_at) ?? '').slice(0, 10))

/** 正文是否为导入的原始 Word（2026-11）：是则换 docx-preview 渲染，不看 content */
const isDocx = computed(() => detail.value?.content_type === 'docx' && !!detail.value?.docx_url)

function goBack() {
  router.back()
}

function open(id: number) {
  if (id > 0) void router.push(href('StudentFeaturedDetail', { id: String(id) }))
}

onMounted(() => {
  void run()
})

// 同页换 id（相关阅读 / 上下篇点击）时重装
watch(
  () => route.params.id,
  () => {
    void run()
  }
)
</script>

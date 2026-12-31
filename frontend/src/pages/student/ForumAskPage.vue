<template>
  <UiPageShell title="我要提问" back @back="goBack">
    <div class="flex w-full max-w-3xl flex-col gap-4">
      <ForumPostForm
        ref="postForm"
        category="question"
        :categories="['discussion', 'question']"
        content-label="正文"
        :content-rows="10"
        title-placeholder="请输入问题标题"
        content-placeholder="请描述你的问题"
        success-message="提问发布成功"
        @success="goBack"
      />

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <UiButton class="max-sm:w-full" @click="goBack">取消</UiButton>
        <UiButton class="max-sm:w-full" variant="primary" :loading="postForm?.submitting" :disabled="!postForm?.canSubmit" @click="postForm?.submit()">发布提问</UiButton>
      </div>
    </div>
  </UiPageShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import ForumPostForm from '@/components/student/ForumPostForm.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiPageShell from '@/components/ui/UiPageShell.vue'

// 表单体（#389）：字段/校验/提交在 ForumPostForm（category=question），本页只留整页壳与跳转
const router = useRouter()
const postForm = ref<InstanceType<typeof ForumPostForm> | null>(null)

function goBack() {
  // 返回问答 Tab
  router.push({ name: 'ForumPage', query: { tab: 'question' } })
}
</script>

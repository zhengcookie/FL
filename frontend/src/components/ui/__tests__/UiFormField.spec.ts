import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import UiFormField from '../UiFormField.vue'

const mountField = (props: Record<string, unknown>, slot = '<input class="form-control" />') =>
  mount(UiFormField, { props: { label: '品牌', ...props }, slots: { default: slot } })

describe('UiFormField', () => {
  it('forId：渲染 for，指向控件 id（改造前 select 字段的 a11y 契约）', () => {
    const w = mountField({ forId: 'vh-brand' }, '<select id="vh-brand" class="form-control" />')
    expect(w.find('.field-label').attributes('for')).toBe('vh-brand')
  })

  it('required：追加必填标记（默认不渲染，故老调用方零视觉变更）', () => {
    const w = mountField({ required: true })
    expect(w.find('.field-required').text()).toBe('*')
  })

  it('error：渲染错误行且带 role=alert（提示可被读屏播报）', () => {
    const w = mountField({ error: '请选择品牌' })
    const err = w.find('.field-error')
    expect(err.exists()).toBe(true)
    expect(err.text()).toBe('请选择品牌')
    expect(err.attributes('role')).toBe('alert')
  })

  it('error 为空串 / undefined：不渲染错误行', () => {
    expect(mountField({ error: '' }).find('.field-error').exists()).toBe(false)
    expect(mountField({ error: undefined }).find('.field-error').exists()).toBe(false)
  })
})

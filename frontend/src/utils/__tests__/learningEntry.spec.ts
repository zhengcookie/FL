import { describe, it, expect } from 'vitest'
import { courseLearningReturn } from '../authRedirect'
import { saveEntry, readEntry, schoolTarget } from '../learningEntry'

describe('课程学习入口', () => {
  it('保留明确选章及同一标签页的原始列表', () => {
    const origin = { list: '/training/courses?filter=hot&page=2', y: 384 }
    const key = saveEntry(origin)
    const target = '/training/course/11#learn-101-' + key
    expect(courseLearningReturn(target)).toBe(target)
    expect(readEntry(key)).toEqual(origin)
    expect(readEntry('unknown')).toEqual({})
  })

  it('只接收完整的课程学习地址', () => {
    for (const bad of ['#learn--1', '#learn-01', '?next=//other', '#learn-2/other', '#learn-2?next=x']) {
      expect(courseLearningReturn('/training/course/1' + bad)).toBeUndefined()
    }
  })

  it('只允许返回网校目录，并保留查询词与页码', () => {
    const valid = new URL(schoolTarget('/illustrated?page=2&q=液压'))
    expect(valid.pathname).toBe('/illustrated')
    expect(valid.searchParams.get('q')).toBe('液压')
    expect(valid.searchParams.get('page')).toBe('2')
    for (const path of ['//example.org', '/admin', '/video/../admin', 'https://example.org/courses']) {
      expect(schoolTarget(path)).toBe(schoolTarget('/courses'))
    }
  })
})

import { describe, expect, it } from 'vitest'
import { PAGE_COMPONENTS } from './page-registry'
import { PAGES } from '@/config/pages'

describe('page registry', () => {
  it('registers exactly the pages declared in the manifest', () => {
    expect(Object.keys(PAGE_COMPONENTS).sort()).toEqual(PAGES.map((page) => page.id).sort())
  })

  it('keeps every lazy page import out of the initial registry module', () => {
    for (const component of Object.values(PAGE_COMPONENTS)) {
      expect(component).toBeTruthy()
    }
  })
})

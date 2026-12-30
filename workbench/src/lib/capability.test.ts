import { describe, expect, it } from 'vitest'
import { capabilityHeld, describeCapability } from './capability'

describe('capability checks', () => {
  it('uses runtime capabilities for dynamic roles', () => {
    expect(capabilityHeld('admin', ['audit.read'], 'audit.read')).toBe(true)
    expect(capabilityHeld('admin', [], 'audit.read')).toBe(false)
    expect(capabilityHeld('tutor', ['course.author'], 'course.author')).toBe(true)
  })

  it('uses the static role table for recruiters', () => {
    expect(capabilityHeld('recruiter', [], 'job.manage')).toBe(true)
    expect(capabilityHeld('recruiter', [], 'course.manage')).toBe(false)
    expect(capabilityHeld(null, [], 'admin.access')).toBe(false)
  })

  it('falls back to the capability key for unknown labels', () => {
    expect(describeCapability('not.a.capability')).toBe('not.a.capability')
    expect(describeCapability('admin.access')).toBe('管理端入口与工作台')
  })
})

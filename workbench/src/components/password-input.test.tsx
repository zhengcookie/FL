import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PasswordInput } from './password-input'

describe('PasswordInput', () => {
  it('toggles password visibility with an accessible button', async () => {
    const user = userEvent.setup()
    render(<PasswordInput aria-label='密码' />)

    const input = screen.getByLabelText('密码')
    expect(input).toHaveAttribute('type', 'password')

    const show = screen.getByRole('button', { name: '显示密码' })
    expect(show).toHaveAttribute('aria-pressed', 'false')
    await user.click(show)

    expect(input).toHaveAttribute('type', 'text')
    const hide = screen.getByRole('button', { name: '隐藏密码' })
    expect(hide).toHaveAttribute('aria-pressed', 'true')
    await user.click(hide)

    expect(input).toHaveAttribute('type', 'password')
  })
})

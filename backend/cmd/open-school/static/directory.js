document.addEventListener('error', event => {
  const image = event.target
  if (!(image instanceof HTMLImageElement) || !image.dataset.fallback) return
  if (image.getAttribute('src') !== image.dataset.fallback) image.src = image.dataset.fallback
  else image.remove()
}, true)
document.addEventListener('click', event => {
  const link = event.target.closest('.card-link')
  if (!link) return
  const back = new URL(link.href).searchParams.get('back')
  try {
    sessionStorage.setItem('school:list', JSON.stringify({ back, y: window.scrollY }))
  } catch {}
})
if (location.hash === '#resume') {
  history.replaceState(history.state, '', location.pathname + location.search)
  try {
    const state = JSON.parse(sessionStorage.getItem('school:list'))
    if (state && state.back === location.pathname + location.search) {
      requestAnimationFrame(() => window.scrollTo(0, state.y))
    }
  } catch {}
}

const filters = document.querySelector('.filters')
if (filters) {
  const select = filters.querySelector('select')
  const keyword = filters.querySelector('input[type=search]')
  const reset = filters.querySelector('.btn-ghost')
  const choices = document.createElement('div')
  choices.className = 'choices'
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', '培训分类')
  for (const option of select.options) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = option.text
    button.addEventListener('click', () => {
      if (option.selected) return
      select.value = option.value
      select.dispatchEvent(new Event('change', { bubbles: true }))
      if (!window.htmx) filters.requestSubmit()
    })
    choices.append(button)
  }
  function syncFilters() {
    reset.hidden = !keyword.value && !select.value
    Array.from(choices.children).forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === select.selectedIndex))
    })
  }
  select.parentElement.append(choices)
  select.hidden = true
  select.labels[0].hidden = true
  filters.addEventListener('input', syncFilters)
  filters.addEventListener('change', syncFilters)
  window.addEventListener('pageshow', syncFilters)
  syncFilters()
}

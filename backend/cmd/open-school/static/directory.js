document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement && event.target.matches('.card-cover')) event.target.remove()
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

(function () {
  if (!('serviceWorker' in navigator)) return
  var refreshing = false
  window.__drSwUpdate = function () {
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (reg && reg.waiting) {
        refreshing = true
        reg.waiting.postMessage({ type: 'SKIP_WAITING' })
      } else {
        location.reload()
      }
    })
  }
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (refreshing) location.reload()
  })
  function announce(reg) {
    window.__drSwWaiting = true
    window.dispatchEvent(new CustomEvent('dr:sw-update'))
  }
  function watch(reg) {
    if (reg.waiting && navigator.serviceWorker.controller) announce(reg)
    reg.addEventListener('updatefound', function () {
      var next = reg.installing
      if (!next) return
      next.addEventListener('statechange', function () {
        if (next.state === 'installed' && navigator.serviceWorker.controller) announce(reg)
      })
    })
  }
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      watch(reg)
      setInterval(function () { reg.update().catch(function () {}) }, 30 * 60 * 1000)
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {})
      })
    }).catch(function () {})
  })
})()

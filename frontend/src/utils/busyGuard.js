const KEY = 'vp.busyReloadAt';
const MIN_GAP_MS = 60 * 1000;

const isOurApi = (input) => typeof input === 'string' && input.startsWith('/api/');

// When the server's daily bandwidth budget runs out it answers every API call with 503 {error:'Busy'} and every page
// load with the short "resting" page. A page that was already open would just lose its data, so on a Busy answer reload
// once: the server then shows the resting page. At most once a minute (remembered in sessionStorage, and in memory when
// storage is blocked), so a page served from a cache while the API says Busy can never loop. The caller still receives
// its response, so its own error text keeps working.
export function installBusyGuard(win, now = Date.now) {
  const original = win.fetch.bind(win);
  let lastInMemory = 0;
  win.fetch = async (...args) => {
    const res = await original(...args);
    if (res.status === 503 && isOurApi(args[0])) {
      try {
        const body = await res.clone().json();
        if (body && body.error === 'Busy') {
          let last = lastInMemory;
          try { last = Math.max(last, Number(win.sessionStorage.getItem(KEY)) || 0); } catch { /* storage blocked */ }
          if (!last || now() - last >= MIN_GAP_MS) {
            lastInMemory = now();
            try { win.sessionStorage.setItem(KEY, String(lastInMemory)); } catch { /* ignore */ }
            win.location.reload();
          }
        }
      } catch { /* not our Busy answer: leave it alone */ }
    }
    return res;
  };
}

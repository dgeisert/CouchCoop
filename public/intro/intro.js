// The Jamference intro. The build adds this to every game's main page, before everything else, so no game has the video or
// any code for it. It plays over the page while the game loads underneath, and knows nothing about the game:
//
// - It goes when the video ends, on a key, a tap or a gamepad button, or when the video cannot play or is slow to come.
//   A game that needs longer to load then shows its own loading screen.
// - The press that skips it is kept from the game, which may already have its menu open underneath.
// - Not on phones used as controllers, and not on a reload: that may be a host coming back to a game in progress.
// - ?auto (a game's own tests) and window.NO_INTRO, set before the page loads (tools/film.mjs), leave it out.
(() => {
  if (window.NO_INTRO || new URLSearchParams(location.search).has('auto')) return;
  if (/reload|back_forward/.test(performance.getEntriesByType('navigation')[0]?.type)) return;
  const START = 4000, MOST = 10000, FADE = 450;                 // ms: to begin playing, for all of it, to fade out
  const box = document.createElement('div'), video = document.createElement('video'), hint = document.createElement('div');
  box.id = 'cc-intro';
  box.style.cssText = `position:fixed;inset:0;z-index:2147483646;margin:0;background:#000;cursor:pointer;touch-action:none;transition:opacity ${FADE}ms`;
  video.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain';
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.setAttribute('aria-label', 'Jamference');   // browsers only start silent videos by themselves
  hint.textContent = 'Press any key or tap to skip';
  hint.style.cssText = 'position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));color:#fff;opacity:.7;font:600 16px system-ui,sans-serif';
  box.append(video, hint);

  let over = false, gone = false, held = '';
  // ------------------------------------------------------------------ keep presses from the game underneath
  const kinds = ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click'];
  function press(e) {
    if (e.type.startsWith('key')) {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(F\d+|Meta|Control|Alt|Shift|CapsLock)/.test(e.key)) return;   // the browser's own keys
      if (gone && e.code !== held) return;
      if (e.type === 'keydown' && !e.repeat) held = e.code;
      if (e.type === 'keyup' && e.code === held) { held = ''; if (gone) letGo(); }
      e.preventDefault();
    } else if (gone) return;
    e.stopImmediatePropagation();
    if (e.type === 'keydown' || e.type === 'pointerdown') end();
  }
  for (const k of kinds) addEventListener(k, press, { capture: true, passive: false });
  // Games ask for the gamepads themselves, so they see none until the intro is gone and its button is up again.
  const pads = navigator.getGamepads?.bind(navigator), down = () => { try { return [...pads()].some((p) => p?.buttons.some((b) => b.pressed)); } catch (e) { return false; } };
  if (pads) navigator.getGamepads = () => [];
  let was = true;                                               // a button still down from the last game does not count
  const watch = pads && setInterval(() => { const now = down(); if (now && !was) end(); was = now; if (gone && !now) { clearInterval(watch); delete navigator.getGamepads; } }, 50);
  const letGo = () => { for (const k of kinds) removeEventListener(k, press, { capture: true }); };

  function end() {
    if (over) return; over = true;
    clearTimeout(late); clearTimeout(most);
    box.style.opacity = 0;
    setTimeout(() => { gone = true; video.pause(); video.removeAttribute('src'); video.load(); box.remove(); if (!held) letGo(); }, FADE);
  }
  const late = setTimeout(end, START), most = setTimeout(end, MOST);
  video.addEventListener('playing', () => clearTimeout(late), { once: true });
  video.addEventListener('ended', end); video.addEventListener('error', end);
  video.src = '__INTRO__';
  document.documentElement.append(box);                         // the page has no body yet
  video.play().catch(end);
})();

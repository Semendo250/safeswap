// Stops pinch zoom everywhere in the app.
// iPhones and iPads ignore user-scalable=no in the viewport tag, so their pinch gestures are blocked here.
const opts = { passive: false };

function block(e) {
  e.preventDefault();
}

// Safari's own pinch gesture events (iPhone and iPad)
document.addEventListener('gesturestart', block, opts);
document.addEventListener('gesturechange', block, opts);
document.addEventListener('gestureend', block, opts);

// Any two-finger touch that moves would pinch-zoom
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  },
  opts
);
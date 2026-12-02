// Thin adapter over ad network SDKs. The game only calls:
//   sdk.init(startFn)   – start once the ad is ready and visible
//   sdk.cta()           – open the store (install button / end card)
//   sdk.gameEnd()       – the playable reached its end card
//   sdk.onPause/onResume(fn) – the ad was hidden/shown, mute and pause there
//
// Supported: MRAID 2/3 (AppLovin, Unity, Mintegral, Vungle, ...),
// ironSource DAPI, Meta (FbPlayableAd), Google (ExitApi), plain browser.

import { STORE_URLS } from '../config.js';

const w = window;
const pauseHandlers = [];
const resumeHandlers = [];
let paused = false;
let ended = false;

export const network =
  w.dapi ? 'dapi'
  : w.mraid ? 'mraid'
  : w.FbPlayableAd ? 'meta'
  : w.ExitApi ? 'google'
  : 'browser';

/** App Store on iOS, Google Play on Android, the web version everywhere else. */
function storeUrl() {
  const ua = navigator.userAgent || '';
  // iPadOS reports itself as a Mac; touch support tells them apart.
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return STORE_URLS.ios;
  if (/Android/i.test(ua)) return STORE_URLS.android;
  return STORE_URLS.web;
}

function setVisible(visible) {
  if (visible === !paused) return;
  paused = !visible;
  (paused ? pauseHandlers : resumeHandlers).forEach((fn) => fn());
}

function init(start) {
  let started = false;
  const startOnce = () => {
    if (started) return;
    started = true;
    start();
  };

  document.addEventListener('visibilitychange', () => setVisible(!document.hidden));

  if (network === 'mraid') {
    const mraid = w.mraid;
    const onViewable = (viewable) => {
      if (viewable) startOnce();
      setVisible(viewable);
    };
    const onReady = () => {
      mraid.addEventListener('viewableChange', onViewable);
      if (mraid.isViewable()) startOnce();
    };
    if (mraid.getState() === 'loading') mraid.addEventListener('ready', onReady);
    else onReady();
    return;
  }

  if (network === 'dapi') {
    const dapi = w.dapi;
    const onViewable = (e) => {
      if (e.isViewable) startOnce();
      setVisible(e.isViewable);
    };
    const onReady = () => {
      dapi.addEventListener('viewableChange', onViewable);
      if (dapi.isViewable()) startOnce();
    };
    if (dapi.isReady()) onReady();
    else dapi.addEventListener('ready', onReady);
    return;
  }

  startOnce();
}

function cta() {
  console.log('[sdk] cta', network);
  switch (network) {
    case 'mraid': w.mraid.open(storeUrl()); break;
    case 'dapi': w.dapi.openStoreUrl(); break;
    case 'meta': w.FbPlayableAd.onCTAClick(); break;
    case 'google': w.ExitApi.exit(); break;
    default: {
      // Plain browser (e.g. the GitHub Pages link): new tab, or the same tab
      // if the browser blocks it. On phones the store app picks the link up.
      const url = storeUrl();
      const tab = w.open(url, '_blank');
      if (!tab) w.location.href = url;
    }
  }
}

function gameEnd() {
  if (ended) return;
  ended = true;
  console.log('[sdk] gameEnd', network);
  // Mintegral and some others listen for these globals.
  if (typeof w.gameEnd === 'function') w.gameEnd();
  if (typeof w.gameReady === 'function') w.gameReady();
}

export const sdk = {
  network,
  init,
  cta,
  gameEnd,
  get paused() { return paused; },
  onPause: (fn) => pauseHandlers.push(fn),
  onResume: (fn) => resumeHandlers.push(fn),
};

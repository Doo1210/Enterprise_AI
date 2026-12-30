<template>
  <svg width="130" height="94" viewBox="0 0 150 110" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="stack" x1="26" y1="39" x2="112" y2="85" gradientUnits="userSpaceOnUse">
        <stop stop-color="#82d9ff"/><stop offset=".48" stop-color="#517aff"/><stop offset="1" stop-color="#a998ff"/>
      </linearGradient>
      <linearGradient id="face" x1="45" y1="15" x2="92" y2="75" gradientUnits="userSpaceOnUse">
        <stop stop-color="#88e6ff"/><stop offset=".38" stop-color="#4890ff"/><stop offset=".83" stop-color="#3653f5"/><stop offset="1" stop-color="#6355ff"/>
      </linearGradient>
      <linearGradient id="side" x1="27" x2="123" gradientUnits="userSpaceOnUse">
        <stop stop-color="#66c6ff"/><stop offset=".5" stop-color="#305def"/><stop offset="1" stop-color="#6444e9"/>
      </linearGradient>
      <path id="plate" d="M33 32 65 14Q75 8 85 14L117 32Q128 38 117 45L85 64Q75 70 65 64L33 45Q22 38 33 32Z"/>
    </defs>
    <use href="#plate" y="32" fill="url(#stack)" opacity=".25"/>
    <use href="#plate" y="28" fill="#eef4ff" stroke="url(#stack)" opacity=".7"/>
    <use href="#plate" y="19" fill="url(#stack)" opacity=".46"/>
    <use href="#plate" y="15" fill="url(#stack)" stroke="#fff" stroke-width="1.3" opacity=".72"/>
    <path d="M28 38v8q0 4 5 7l32 19q10 6 20 0l32-19q5-3 5-7v-8Z" fill="url(#side)"/>
    <use href="#plate" fill="url(#face)" stroke="#dcf6ff" stroke-width="1.4"/>
    <path d="m64 30-13 8 13 8m22-16 13 8-13 8M79 27l-8 22" stroke="white" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M119 3c1 9 3 11 11 12-8 1-10 3-11 12-1-9-3-11-11-12 8-1 10-3 11-12Z" fill="#7198ff"/>
    <path d="M19 49q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" fill="#8fc7ff"/>
    <circle cx="129" cy="63" r="3.2" fill="#ac9aff"/><circle cx="39" cy="16" r="2.5" fill="#ace0ff"/>
  </svg>
</template>

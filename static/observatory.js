/* Shared 24-unit glyphs. Decorative SVGs never intercept action or selection taps. */
window.Observatory = (() => {
  const paths = {
    back:'M20 12H4m7-7-7 7 7 7',
    close:'M5 5l14 14M5 19 19 5',
    find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3 3 3-3-3-3',
    book:'M12 20C9 17 5 17 2 17V5q5 0 10 3 5-3 10-3v12q-7 0-10 3Zm0-12v12M5 9l4 1.5M5 12l4 1.5M15 10l4-1m-4 4 4-1M12 1v4m-2-2h4',
    shield:'M12 2 3 6c0 8 3 12 9 16 6-4 9-8 9-16ZM12 6v11M7 8l5 3 5-3',
    card:'M8 3h12v17H8zM5 6l-3 1 3 15 9-1m0-14 3 4-3 4-3-4z',
    swords:'M14.5 8 19 3l3-1-1 4-5 5M2 22l6-6m-4-3 7 7m-5-2-1-1 5-6M2 2l4 1 13 14-2 2L3 6ZM13 20l7-7m-4 3 6 6',
    star:'M12 1l2.4 7.6L22 6l-5.4 6 5.4 6-7.6-2.6L12 23l-2.4-7.6L2 18l5.4-6L2 6l7.6 2.6Z',
    crystal:'M12 1 4 8l2 9 6 6 6-6 2-9ZM4 8l8 4 8-4m-8 4v11M8 10l4-9 4 9',
    chevron:'M8 4l8 8-8 8',
    eye:'M1 12Q11-2 23 12 11 26 1 12Zm15 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    settings:'M10 2h4l.6 2.6 2.5 1.1L20 5l2 3.4-2 2v3.2l2 2-2 3.4-2.9-.7-2.5 1.1L14 22h-4l-.6-2.6-2.5-1.1L4 19l-2-3.4 2-2v-3.2l-2-2L4 5l2.9.7 2.5-1.1ZM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
    sound:'M2 9h4l6-5v16l-6-5H2ZM16 8q4 4 0 8m3-11q6 7 0 14',
    trophy:'M6 3h12c0 8-2 11-6 12-4-1-6-4-6-12ZM6 6H2q1 7 6 7m10-7h4q-1 7-6 7m-4 2v4m-5 2h10M11 8h2m-1-1v2',
    puzzle:'M9 2l-4 2-3 5v4l4 6 4 2m4-19 5 3 3 5m0 4-3 5-5 3M10 6l4 3-2 3 3 2-5 4 1-4-3-2 3-3Z',
    reset:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
    check:'M3 12l6 6L21 5',
    plus:'M4 12h16M12 4v16'
  };
  function icon(name) {
    return '<svg class="sky-symbol" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name] || paths.star)+'"/></svg>';
  }
  return { icon };
})();

// Inline scripts that run before the stylesheet paints. Their text is hashed into the CSP
// (src/headers.mjs), so script-src needs no 'unsafe-inline'. Change the text and the hash follows.
export const THEME_JS = String.raw`(function(){var d=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){}};d.dataset.theme=g('baid-theme')==='light'?'light':'dark';if(g('baid-view')==='agent')d.dataset.view='agent';if(g('baid-motion')==='reduce')d.classList.add('reduce-motion');d.classList.add('js');addEventListener('pagereveal',function(e){if(e.viewTransition)d.classList.add('vt')})})()`;
export const THEME_404_JS = `try{if(localStorage.getItem('baid-theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;

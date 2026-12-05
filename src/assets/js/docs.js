// /docs only: highlight the section being read in the table of contents, and close the phone list after a pick.
// Without this the links still work; it only sets aria-current="location" on the link of the section nearest the top.
const links = [...document.querySelectorAll('.doc-toc a, .doc-tocm a')];
const heads = [...new Set(links.map((a) => a.hash.slice(1)))].map((id) => document.getElementById(id)).filter(Boolean);
if (heads.length && 'IntersectionObserver' in window) {
  const show = (id) => links.forEach((a) => (a.hash.slice(1) === id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
  const above = new Set();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.boundingClientRect.top < e.rootBounds.height * 0.3 || e.isIntersecting ? above.add(e.target) : above.delete(e.target)));
    // the last heading that has reached the top third of the screen
    const cur = heads.filter((h) => above.has(h)).pop() || heads[0];
    show(cur.id);
  }, { rootMargin: '0px 0px -70% 0px' });
  heads.forEach((h) => io.observe(h));
}
document.querySelectorAll('.doc-tocm a').forEach((a) => a.addEventListener('click', () => { a.closest('details').open = false; }));

'use strict';
// A small, non-executable subset of Markdown for the four bundled handbooks.
function guidePage(n) {
  const titles = ['Программа на год', 'Подготовка к МГТУ', 'Личный стенд', 'Источники'];
  const paths = ['CURRICULUM.md', 'BMSTU.md', 'LAB_SETUP.md', 'SOURCES.md'];
  const index = Number.isInteger(n) && n >= 0 && n < titles.length ? n : 0;
  const lines = GUIDES[index].replace(/^\uFEFF/, '').split(/\r?\n/);
  const jump = (id, label) => `<button type="button" data-guide-section="${id}">${esc(label)}</button>`;
  function link(label, href) {
    const local = paths.indexOf(href.replace(/^(?:\.\.\/|docs\/)/, ''));
    if (local >= 0) return button('guide:' + local, esc(label), 'ghost');
    if (/^https:\/\/[^\s"'<>\\]+$/i.test(href)) {
      try {
        const url = new URL(href);
        if (url.protocol === 'https:' && !url.username && !url.password)
          return `<a href="${esc(url.href)}" rel="noopener noreferrer" target="_blank">${esc(label)}</a>`;
      } catch { /* Unparseable text stays inert. */ }
    }
    return esc(label) + (href === 'ROADMAP.md' ? ' (ROADMAP.md в архиве)' : '');
  }
  function inline(text) {
    const tokens = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
    let start = 0, html = '';
    for (const m of text.matchAll(tokens)) {
      html += esc(text.slice(start, m.index));
      html += m[1] ? '<code>' + esc(m[1]) + '</code>' : m[2] ? link(m[2], m[3]) : '<strong>' + esc(m[4]) + '</strong>';
      start = m.index + m[0].length;
    }
    return html + esc(text.slice(start));
  }
  const contents = [], parts = [];
  let title = titles[index], section = title;
  for (let i = 0; i < lines.length;) {
    const line = lines[i++].trim();
    if (!line) continue;
    const head = line.match(/^(#{1,3})\s+(.+)/);
    if (head) {
      const level = head[1].length;
      if (level === 1) { title = head[2]; continue; }
      section = head[2];
      const id = 'guide-' + index + '-' + contents.length;
      contents.push(`<li class="guide-link-${level}">${jump(id, section)}</li>`);
      parts.push(`<div class="guide-heading" id="${id}" tabindex="-1"><h${level}>${esc(section)}</h${level}>${jump('guide-top','↑ Содержание')}</div>`);
      continue;
    }
    if (/^(```|~~~)/.test(line)) {
      const fence = line.slice(0, 3), code = [];
      while (i < lines.length && lines[i].trim() !== fence) code.push(lines[i++]);
      i++;
      parts.push(`<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (line.startsWith('|')) {
      const cells = row => row.trim().replace(/^\||\|$/g, '').split('|').map(x=>x.trim());
      const columns = cells(line);
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const values = cells(lines[i++]);
        if (values.every(x => /^:?-+:?$/.test(x))) continue;
        rows.push('<tr>' + values.map((x,j)=>j ? '<td>'+inline(x)+'</td>' : '<th scope="row">'+inline(x)+'</th>').join('') + '</tr>');
      }
      parts.push(`<div class="guide-table" tabindex="0" role="region" aria-label="${esc(section)}"><table><thead><tr>${columns.map(x=>'<th scope="col">'+inline(x)+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
      continue;
    }
    const kind = /^\d+\.\s+/.test(line) ? 'ol' : /^-\s+/.test(line) ? 'ul' : '';
    if (kind) {
      const marker = kind === 'ol' ? /^\d+\.\s+/ : /^-\s+/;
      const items = [line];
      while (i < lines.length && marker.test(lines[i].trim())) items.push(lines[i++].trim());
      parts.push(`<${kind}>${items.map(x=>'<li>'+inline(x.replace(marker,''))+'</li>').join('')}</${kind}>`);
      continue;
    }
    parts.push('<p>'+inline(line)+'</p>');
  }
  const crossLinks = titles.map((label,j)=> j===index ? '' : button('guide:'+j,esc(label),'secondary')).join('');
  return `<article class="guide">
    <div class="between">${button('go:dict','К библиотеке','ghost')}<span class="muted">${icon('book',20)} Материал ${index+1} из 4</span></div>
    <h1>${esc(title)}</h1>
    <div class="guide-toc" id="guide-top" tabindex="-1"><h2>Содержание</h2><ul>${contents.join('')}</ul></div>
    ${parts.join('')}
    <footer class="actions">${crossLinks}${button('go:dict','К библиотеке','ghost')}</footer>
  </article>`;
}
if (typeof document !== 'undefined') document.addEventListener('click', event => {
  const control = event.target.closest('.guide [data-guide-section]');
  if (!control) return;
  const target = document.getElementById(control.dataset.guideSection);
  if (!target || !control.closest('.guide').contains(target)) return;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
});

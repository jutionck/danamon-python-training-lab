// The manifest changes only after GitHub Pages publishes a complete artifact.
(() => {
  const base = new URL('.', document.currentScript.src);
  const marker = 'meta[name="course-revision"]';
  let revision = document.querySelector(marker).content;
  const panel = document.getElementById('trainer-materials');
  let catalog = panel && JSON.parse(document.getElementById('course-catalog').textContent);
  let checking = false;

  function versioned(path, version) {
    const url = new URL(path, base);
    url.searchParams.set('v', version);
    return url;
  }

  async function read(url, format) {
    const response = await fetch(url, {cache: 'no-store'});
    if (!response.ok) throw new Error('Publication is unavailable');
    return response[format]();
  }

  function link(text, url) {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  async function sessionChanges(before, session, nextRevision) {
    const url = versioned(session.page, nextRevision);
    const group = document.createElement('section');
    const heading = document.createElement('strong');
    heading.textContent = session.title;
    group.append(heading);
    const cells = Object.keys(session.cells).filter(id => before?.cells[id] !== session.cells[id]);
    if (cells.length) {
      const html = await read(url, 'text');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (doc.querySelector(marker)?.content !== nextRevision) throw new Error('Waiting for session publication');
      for (const id of cells) {
        const cell = doc.getElementById(id);
        if (!cell) continue;
        const row = document.createElement('div');
        url.hash = id;
        const title = cell.querySelector('h1,h2,h3,h4,h5,h6')?.textContent;
        const code = cell.querySelector(':scope > pre > code');
        row.append(link(title || (code ? 'Updated code cell' : 'Updated material'), url));
        // Show trainer text as text, including code. Never execute it in the lab.
        const preview = document.createElement(code ? 'pre' : 'p');
        const text = (code || cell).textContent.trim();
        preview.textContent = text.length > 360 ? text.slice(0, 360) + '…' : text;
        row.append(preview);
        group.append(row);
      }
    } else {
      group.append(document.createElement('br'), link('Read the updated session', url));
    }
    const lab = versioned('lab/index.html', nextRevision);
    lab.searchParams.set('path', session.edition);
    group.append(link('Open this published notebook in a new tab ↗', lab));
    return group;
  }

  async function updateLab(nextRevision) {
    const next = await read(versioned('course-catalog.json', nextRevision), 'json');
    if (next.revision !== nextRevision) throw new Error('Waiting for course publication');
    const updates = document.createDocumentFragment();
    for (const [name, session] of Object.entries(next.sessions)) {
      const before = catalog.sessions[name];
      if (before?.edition !== session.edition) {
        updates.append(await sessionChanges(before, session, nextRevision));
      }
    }
    for (const [name, digest] of Object.entries(next.data)) {
      if (catalog.data[name] !== digest) {
        updates.append(link('Updated file · ' + name, versioned('files/data/' + name, nextRevision)));
      }
    }
    const nav = panel.querySelector('nav');
    nav.replaceChildren(...Object.values(next.sessions).map(session =>
      link(session.title + ' ↗', versioned(session.page, nextRevision))));
    document.getElementById('trainer-changes').replaceChildren(updates);
    document.getElementById('trainer-status').textContent = 'The trainer published a course update. Your notebook is still open.';
    if (document.querySelector('#live-panel:not([hidden])')) {
      panel.querySelector('summary').textContent = 'New materials';
    } else {
      panel.querySelector('details').open = true;
    }
    catalog = next;
    revision = nextRevision;
  }

  async function check() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      // Vary the URL as well as the browser cache mode for Pages CDN caches.
      const manifest = await read(versioned('course-version.json', Math.floor(Date.now() / 15000)), 'json');
      if (!/^[a-f0-9]{16}$/.test(manifest.revision) || manifest.revision === revision) return;
      if (panel) {
        await updateLab(manifest.revision);
      } else {
        const url = versioned(location.href, manifest.revision);
        const html = await read(url, 'text');
        const doc = new DOMParser().parseFromString(html, 'text/html');
        if (doc.querySelector(marker)?.content === manifest.revision) location.replace(url.href);
      }
    } catch {
      // An offline device or a partially propagated deployment retries on the next check.
    } finally {
      checking = false;
    }
  }

  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
  setInterval(check, 15000);
  check();
})();

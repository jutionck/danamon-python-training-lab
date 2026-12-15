// Each presentation has an independent, unlisted address. Only the trainer captures a tab.
(() => {
  const element = name => document.getElementById('live-' + name);
  const dock = element('class');
  const panel = element('panel');
  const toggle = element('toggle');
  const status = element('status');
  const invitation = element('invitation');
  const video = element('video');
  const end = element('end');
  const materials = document.querySelector('#trainer-materials details');
  const labURL = new URL('lab/index.html', document.currentScript.src);
  let current = null;
  let library;

  // Load the pinned client only when someone starts or joins a class.
  function loadPeer() {
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
        script.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
        script.crossOrigin = 'anonymous';
        script.onload = () => resolve(window.Peer);
        script.onerror = () => {
          library = null;
          reject(new Error('Could not load the live video client. Check your network and try again.'));
        };
        document.head.append(script);
      });
    }
    return library;
  }

  function resizeLab() {
    window.dispatchEvent(new Event('resize'));
  }

  function show(open) {
    if (open) materials.open = false;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    resizeLab();
  }

  function finish(session, message) {
    if (session !== current) return;
    current = null;
    clearTimeout(session.timeout);
    clearTimeout(session.reconnect);
    session.stream?.getTracks().forEach(track => track.stop());
    session.peer?.destroy();
    video.srcObject = null;
    dock.classList.remove('watching', 'expanded');
    video.hidden = element('expand').hidden = end.hidden = element('presenter').hidden = true;
    element('expand').textContent = 'Enlarge';
    element('lobby').hidden = false;
    element('url').value = '';
    element('copy').textContent = 'Copy link';
    toggle.textContent = 'Live class';
    status.textContent = message;
    resizeLab();
  }

  function start(presenting) {
    const session = {presenting};
    current = session;
    element('lobby').hidden = true;
    end.hidden = false;
    end.textContent = 'Cancel';
    status.textContent = presenting ? 'Choose a browser tab to share.' : 'Connecting to the trainer…';
    session.timeout = setTimeout(() => finish(session, 'Connection timed out. Check your network and the class link.'), 35000);
    return session;
  }

  async function connect(session) {
    const Peer = await loadPeer();
    if (current !== session) return;
    const peer = new Peer(crypto.randomUUID(), {secure: true});
    session.peer = peer;
    peer.on('error', error => {
      if (session !== current) return;
      if (session.presenting && ['peer-unavailable', 'webrtc'].includes(error.type)) return;
      if (error.type === 'network' && peer.disconnected && session.ready) return;
      finish(session, error.type === 'peer-unavailable'
        ? 'This session is offline. Ask the trainer for the current link.'
        : 'Live connection failed. Check your network and try again.');
    });
    peer.on('disconnected', () => {
      if (session !== current || !session.ready) return;
      status.textContent = 'Reconnecting to the class service…';
      session.reconnect = setTimeout(() => {
        if (current === session && peer.disconnected && !peer.destroyed) peer.reconnect();
      }, 2500);
    });
    return peer;
  }

  async function present() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      status.textContent = 'To present, open this page in desktop Chrome or Edge over HTTPS.';
      return;
    }
    const session = start(true);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {displaySurface: 'browser', frameRate: {ideal: 10, max: 15}},
        audio: false, preferCurrentTab: true, monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude'
      });
      if (session !== current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      session.stream = stream;
      const [track] = stream.getVideoTracks();
      if (track.getSettings().displaySurface !== 'browser') {
        finish(session, 'Choose a single browser tab in desktop Chrome or Edge.');
        return;
      }
      track.contentHint = 'detail';
      track.onended = () => finish(session, 'You stopped sharing.');
      status.textContent = 'Creating your class link…';
      const peer = await connect(session);
      if (!peer) return;
      const viewers = new Set();
      function count() {
        if (session === current) status.textContent = 'Sharing your tab · ' + viewers.size + ' watching';
      }
      peer.on('open', id => {
        if (current !== session) return;
        clearTimeout(session.timeout);
        session.ready = true;
        const url = new URL(labURL);
        url.hash = 'watch=' + id;
        element('url').value = url.href;
        element('presenter').hidden = false;
        toggle.textContent = 'Sharing tab';
        end.textContent = 'Stop sharing';
        count();
      });
      peer.on('call', call => call.close());
      peer.on('connection', channel => {
        if (channel.label !== 'watch') return channel.close();
        channel.on('open', () => {
          if (current !== session || !stream.active) return channel.close();
          const call = peer.call(channel.peer, stream);
          if (!call) return channel.close();
          viewers.add(channel);
          count();
          function leave() {
            if (!viewers.delete(channel)) return;
            channel.close();
            call.close();
            count();
          }
          channel.on('close', leave);
          channel.on('error', leave);
          call.on('close', leave);
          call.on('error', leave);
        });
      });
    } catch (error) {
      finish(session, error.name === 'NotAllowedError' ? 'Tab sharing canceled or blocked.' : error.message);
    }
  }

  function trainerId(value) {
    try {
      const url = new URL(value);
      if (url.origin !== labURL.origin || url.pathname !== labURL.pathname) return;
      return /^#watch=([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.exec(url.hash)?.[1];
    } catch {
      return;
    }
  }

  async function watch(event) {
    event.preventDefault();
    const id = trainerId(invitation.value.trim());
    if (!id) {
      status.textContent = 'Paste the full live link copied by your trainer.';
      return;
    }
    const session = start(false);
    try {
      const peer = await connect(session);
      if (!peer) return;
      const lost = () => finish(session, 'The live connection closed. You can rejoin if the trainer is still sharing.');
      peer.on('open', () => {
        if (current !== session) return;
        if (session.ready) {
          status.textContent = 'Watching live · Read only';
          return;
        }
        const channel = peer.connect(id, {label: 'watch'});
        channel.on('close', lost);
        channel.on('error', lost);
      });
      peer.on('connection', channel => channel.close());
      peer.on('call', call => {
        if (current !== session || call.peer !== id || session.call) return call.close();
        session.call = call;
        call.on('close', lost);
        call.on('error', lost);
        call.on('stream', stream => {
          if (current !== session) return;
          clearTimeout(session.timeout);
          session.ready = true;
          stream.oninactive = lost;
          video.srcObject = stream;
          video.hidden = element('expand').hidden = false;
          dock.classList.add('watching');
          status.textContent = 'Watching live · Read only';
          toggle.textContent = 'Watching live';
          end.textContent = 'Leave';
          resizeLab();
        });
        call.answer();
      });
    } catch (error) {
      finish(session, error.message);
    }
  }

  element('copy').onclick = async () => {
    const input = element('url');
    try {
      await navigator.clipboard.writeText(input.value);
      element('copy').textContent = 'Copied';
    } catch {
      input.select();
      element('copy').textContent = 'Copy the selected link';
    }
  };
  element('expand').onclick = () => {
    element('expand').textContent = dock.classList.toggle('expanded') ? 'Reduce' : 'Enlarge';
    resizeLab();
  };
  toggle.onclick = () => show(panel.hidden);
  element('hide').onclick = () => show(false);
  materials.addEventListener('toggle', () => {
    if (materials.open) {
      materials.querySelector('summary').textContent = 'Trainer materials';
      show(false);
    }
  });
  element('join').onsubmit = watch;
  element('start').onclick = present;
  end.onclick = () => finish(current, current.presenting ? 'You stopped sharing.' : 'You left the live class.');
  window.addEventListener('pagehide', () => { if (current) finish(current, 'Session closed.'); });
  // Keep JupyterLab keyboard shortcuts from handling class form input.
  dock.addEventListener('keydown', event => event.stopPropagation());
  function openInvitation() {
    if (current) return;
    if (trainerId(location.href)) {
      invitation.value = location.href;
      show(true);
    } else if (location.hash === '#live') {
      show(true);
    }
  }
  window.addEventListener('hashchange', openInvitation);
  openInvitation();
})();

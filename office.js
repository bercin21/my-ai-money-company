/* Üç boyutlu ofis. Yalnızca gösterir: karakter, ancak gerçek bir görev sürerken "çalışıyor" görünür. */
(function () {
  const T = window.THREE; if (!T) return;
  const DESKS = { ceo: [0, -11, 0], global: [-13, -10, 0], bist: [-7, -10, 0], us: [7, -10, 0], crypto: [13, -10, 0], fund: [-15, -3.5, 1], news: [-15, 2.5, 1], hunter: [-15, 8.5, 1], fundamental: [15, -3.5, 3], technical: [15, 2.5, 3], risk: [15, 8.5, 3], business: [-5.4, 11, 2], advisor: [-10.4, 11, 2], auditor: [6, 11, 2] };
  const RUGS = [[0, -11, 6, 5, 0xe2332d], [-10, -10, 11.5, 5, 0x2f8fd0], [10, -10, 11.5, 5, 0x2f8fd0], [-15, 2.5, 5, 18, 0x8f7be0], [15, 2.5, 5, 18, 0x50606e], [-5.4, 11, 4.6, 5, 0x35b36b], [-10.4, 11, 4.6, 5, 0x9a6bd1], [6, 11, 7, 5, 0x50606e]];
  window.createOffice = function (cv, agents, on) {
    let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.1, 160);
    const hemi = new T.HemisphereLight(0xffffff, 0x99a08a, 0.62), sun = new T.DirectionalLight(0xfff2d8, 0.62);
    sun.position.set(-14, 26, 16); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 70 }); sun.shadow.bias = -0.0008; S.add(hemi, sun);
    const mats = {}, M = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
    const box = (p, w, h, d, c, x, y, z, sh = true) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'object' ? c : M(c)); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; p.add(m); return m; };
    /* zemin, duvar, bahçe */
    const grass = box(S, 120, 1, 120, 0x63b54a, 0, -0.75, 0, false), floor = box(S, 40, 0.5, 32, 0xf1dfc0, 0, -0.25, 0, false);
    for (let i = -19; i < 20; i += 2) box(S, 0.04, 0.01, 32, 0xdcc59d, i, 0.005, 0, false);
    RUGS.forEach(([x, z, w, d, c], i) => box(S, w, 0.03, d, c, x, 0.02 + i * .002, z, false));
    const wall = (w, d, x, z, h) => { box(S, w, h, d, 0xfdfbf5, x, h / 2, z); box(S, w + .06, .25, d + .06, 0xe2332d, x, h + .1, z); };
    wall(40, .5, 0, -15.8, 7.4); wall(.5, 32, -19.8, 0, 1.4); wall(.5, 32, 19.8, 0, 1.4); wall(15, .5, -12.3, 15.8, 1); wall(15, .5, 12.3, 15.8, 1);
    [-11, 11].forEach(x => { box(S, 7.4, 2.6, .1, 0xffffff, x, 3.2, -15.5); box(S, 7, 2.2, .12, new T.MeshBasicMaterial({ color: 0x9edcff }), x, 3.2, -15.47, false); box(S, .15, 2.2, .16, 0xffffff, x, 3.2, -15.44); });
    [[-26, -14], [-27, 4], [27, -8], [26, 9], [-9, 23], [10, 24], [-24, 17], [23, 20], [-14, -24], [2, -25], [17, -23]].forEach(([x, z], i) => { box(S, .9, 3, .9, 0x8a5a33, x, 1.2, z); box(S, 3.6, 2.6, 3.6, i % 2 ? 0x3f9a3a : 0x52ad42, x, 3.6, z); box(S, 2.2, 1.6, 2.2, i % 2 ? 0x4fae45 : 0x66c053, x, 5.6, z); });
    [[-18.4, -14], [18.4, -14], [-18.4, 14], [18.4, 14]].forEach(([x, z]) => { box(S, 1, .9, 1, 0xffffff, x, .45, z); box(S, 1.3, 1.5, 1.3, 0x3f9a3a, x, 1.6, z); });
    /* toplantı masası */
    const table = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, .25, 32), M(0xb5763f)); table.position.y = 1.15; table.castShadow = table.receiveShadow = true; S.add(table);
    const leg = new T.Mesh(new T.CylinderGeometry(.8, 1.1, 1.1, 16), M(0x7a4c28)); leg.position.y = .55; S.add(leg);
    /* yazılı yüzeyler */
    const board = (w, h, W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new T.CanvasTexture(c); t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t })); return { c, g: c.getContext('2d'), t, m }; };
    const wrap = (g, s, x, y, w, lh, n) => { const W = String(s || '').split(' '); let l = '', k = 0; for (let i = 0; i < W.length; i++) { const q = l ? l + ' ' + W[i] : W[i]; if (g.measureText(q).width > w && l) { if (++k >= n) { g.fillText(l.replace(/.$/, '…'), x, y); return; } g.fillText(l, x, y); y += lh; l = W[i]; } else l = q; } g.fillText(l, x, y); };
    const F = (s, w = 700) => `${w} ${s}px "Baloo 2",system-ui,sans-serif`;
    const big = board(9.6, 3.6, 1024, 384); big.m.position.set(0, 5, -15.42); S.add(big.m); box(S, 10, 4, .12, 0x1b2733, 0, 5, -15.52);
    /* karakter */
    const person = a => {
      const g = new T.Group(), skin = M(new T.Color(a.skin).getHex()), sh = M(new T.Color(a.shirt).getHex()), hair = M(new T.Color(a.hair).getHex()), pants = M(a.pants || 0x2c3a4b);
      box(g, 1, 1.05, .55, sh, 0, 1.5, 0); const L = [-.26, .26].map(x => { const p = new T.Group(); p.position.set(x, .98, 0); box(p, .46, .98, .5, pants, 0, -.49, 0); g.add(p); return p; });
      const R = [-.72, .72].map(x => { const p = new T.Group(); p.position.set(x, 1.95, 0); box(p, .38, .6, .45, sh, 0, -.28, 0); box(p, .36, .45, .43, skin, 0, -.78, 0); g.add(p); return p; });
      const face = board(.8, .8, 128, 128), q = face.g; q.fillStyle = a.skin; q.fillRect(0, 0, 128, 128); q.fillStyle = '#1b2733'; q.beginPath(); q.arc(42, 56, 8, 0, 7); q.arc(86, 56, 8, 0, 7); q.fill(); q.lineWidth = 6; q.lineCap = 'round'; q.strokeStyle = '#1b2733'; q.beginPath(); q.arc(64, 72, 20, .35, 2.8); q.stroke();
      if (['ceo', 'fundamental', 'auditor'].includes(a.id)) { q.lineWidth = 5; q.strokeRect(24, 40, 34, 32); q.strokeRect(70, 40, 34, 32); q.beginPath(); q.moveTo(58, 54); q.lineTo(70, 54); q.stroke(); }
      const hd = box(g, .82, .8, .8, skin, 0, 2.45, 0); face.m.material = new T.MeshLambertMaterial({ map: face.t }); face.m.position.z = .405; hd.add(face.m);
      box(g, .9, .28, .88, hair, 0, 2.92, 0); box(g, .9, ['ceo', 'us', 'fund', 'technical', 'hunter', 'auditor'].includes(a.id) ? 1.1 : .5, .2, hair, 0, ['ceo', 'us', 'fund', 'technical', 'hunter', 'auditor'].includes(a.id) ? 2.4 : 2.7, -.42);
      g.userData = { L, R }; return g;
    };
    const label = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const t = new T.CanvasTexture(c); const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(4.2, 1.31, 1); s.position.y = 4; s.renderOrder = 9; return { c, g: c.getContext('2d'), t, s, key: '' }; };
    const paintLabel = (l, name, sub, mode) => { const key = name + sub + mode; if (l.key === key) return; l.key = key; const g = l.g; g.clearRect(0, 0, 512, 160); g.fillStyle = mode === 'work' ? '#ffc933' : mode === 'me' ? '#e2332d' : '#ffffff'; g.beginPath(); const w = 440, x = 36; g.moveTo(x + 24, 8); g.arcTo(x + w, 8, x + w, 130, 24); g.arcTo(x + w, 130, x, 130, 24); g.arcTo(x, 130, x, 8, 24); g.arcTo(x, 8, x + w, 8, 24); g.fill(); g.textAlign = 'center'; g.fillStyle = mode === 'me' ? '#fff' : '#1b2733'; g.font = F(46); g.fillText(name, 256, 62, 420); g.font = F(32, 600); g.fillText(sub, 256, 108, 420); l.t.needsUpdate = true; };
    const col = [{ x: 0, z: 0, r: 3.9 }], pick = [], N = {};
    agents.forEach((a, i) => {
      const [x, z, d] = DESKS[a.id], g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][d]; S.add(g);
      box(g, 3.2, .16, 1.4, a.id === 'ceo' ? 0x8b4a2b : 0xffffff, 0, 1.25, .9); [-1.4, 1.4].forEach(k => box(g, .16, 1.2, 1.2, 0x9aa6b1, k, .6, .9));
      box(g, 1.9, 1.15, .1, 0x1b2733, 0, 2.05, 1.25); box(g, .2, .3, .2, 0x1b2733, 0, 1.4, 1.25);
      const sc = board(1.76, 1.01, 352, 202); sc.m.position.set(0, 2.05, 1.31); g.add(sc.m);
      box(g, .9, .12, .9, 0x39424d, 0, .78, -.35); box(g, .9, 1, .12, 0x39424d, 0, 1.3, -.82);
      col.push({ x: x + Math.sin(g.rotation.y) * .5, z: z + Math.cos(g.rotation.y) * .5, r: 1.9 });
      const p = person(a), l = label(); p.add(l.s); S.add(p); p.traverse(o => { o.userData.agent = a.id; }); pick.push(p);
      const loc = (lx, lz) => { const v = new T.Vector3(lx, 0, lz).applyAxisAngle(new T.Vector3(0, 1, 0), g.rotation.y); return { x: x + v.x, z: z + v.z }; };
      const ang = i / agents.length * Math.PI * 2 + Math.PI, seat = { x: Math.sin(ang) * 4.5, z: Math.cos(ang) * 4.5 };
      const home = loc(0, -.25), side = loc(2.5, -.25); p.position.set(home.x, 0, home.z); p.rotation.y = g.rotation.y;
      N[a.id] = { a, p, l, sc, home, side, seat, rot: g.rotation.y, place: 'home', path: [], work: false, sit: true };
    });
    const me = person({ id: 'me', skin: '#f2c9a5', shirt: '#ffc933', hair: '#4a2a1a', pants: 0x3b6fb5 }), ml = label(); paintLabel(ml, 'Sen', 'Şirket sahibi', 'me'); ml.s.scale.set(3.2, 1, 1); me.add(ml.s); me.position.set(0, 0, 7.6); me.rotation.y = Math.PI; S.add(me);
    let yaw = 0, pitch = .5, dist = 17, goal = null, goalAgent = null, run = true, dirty = true, raf = 0, lastT = 0; const keys = {}, foc = new T.Vector3(0, 1.4, 2);
    const setTheme = night => { S.background = new T.Color(night ? 0x14253f : 0x8fd6f7); S.fog = new T.Fog(S.background.getHex(), 45, 95); hemi.intensity = night ? .45 : .62; sun.intensity = night ? .4 : .62; sun.color.set(night ? 0xa9c4ff : 0xfff2d8); dirty = true; };
    const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dist = Math.max(dist, w < 560 ? 22 : 14); dirty = true; };
    const limb = (p, t, walk, work, sit) => { const { L, R } = p.userData, k = walk ? Math.sin(t * 9) * .7 : 0; L[0].rotation.x = sit ? -1.45 : k; L[1].rotation.x = sit ? -1.45 : -k; R[0].rotation.x = work ? -1.1 + Math.sin(t * 13) * .16 : sit ? -.5 : -k; R[1].rotation.x = work ? -1.1 - Math.sin(t * 13) * .16 : sit ? -.5 : k; p.position.y = sit ? -.2 : 0; };
    const step = (p, to, v, dt) => { const dx = to.x - p.position.x, dz = to.z - p.position.z, d = Math.hypot(dx, dz); if (d < .12) return true; const m = Math.min(d, v * dt); p.position.x += dx / d * m; p.position.z += dz / d * m; p.rotation.y = Math.atan2(dx, dz); return false; };
    const reduce = matchMedia('(prefers-reduced-motion:reduce)');
    const frame = now => {
      raf = 0; if (!run) return; const t = now / 1000, dt = Math.min(.05, t - lastT || .016); lastT = t; let busy = dirty; dirty = false;
      for (const id in N) {
        const n = N[id]; let walk = false;
        if (n.path.length) { busy = true; if (reduce.matches) { const e = n.path[n.path.length - 1]; n.p.position.set(e.x, 0, e.z); n.path = []; } else { walk = true; if (step(n.p, n.path[0], 5, dt)) n.path.shift(); } if (!n.path.length) { n.p.rotation.y = n.place === 'home' ? n.rot : Math.atan2(-n.seat.x, -n.seat.z); walk = false; } }
        if (n.work) busy = true; limb(n.p, reduce.matches ? 0 : t, walk, n.work && !walk, n.place === 'home' && !n.path.length);
      }
      let vx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), vz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0), walk = false;
      if (vx || vz) { goal = goalAgent = null; const c = Math.cos(yaw), s = Math.sin(yaw), q = Math.hypot(vx, vz); step(me, { x: me.position.x + (vx * c + vz * s) / q * 9, z: me.position.z + (vz * c - vx * s) / q * 9 }, 7, dt); walk = true; }
      else if (goal) { walk = true; const near = goalAgent && Math.hypot(goal.x - me.position.x, goal.z - me.position.z) < 3.4; const ox = me.position.x, oz = me.position.z; if (near || step(me, goal, 7, dt)) { const g = goalAgent; goal = goalAgent = null; walk = false; if (g) on.open(g); } else { block(); if (Math.hypot(me.position.x - ox, me.position.z - oz) < .004) { const g = goalAgent; goal = goalAgent = null; if (g) on.open(g); } } }
      if (walk) { block(); busy = true; } limb(me, t, walk, false, false);
      const f = new T.Vector3(me.position.x * .72, 1.4, me.position.z * .72 - 1.2); if (foc.distanceTo(f) > .02) busy = true; foc.lerp(f, reduce.matches ? 1 : .09);
      cam.position.set(foc.x + Math.sin(yaw) * Math.cos(pitch) * dist, foc.y + Math.sin(pitch) * dist, foc.z + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(foc);
      for (const id in N) { const n = N[id], k = Math.max(.5, Math.min(1.15, cam.position.distanceTo(n.p.position) / 22)); n.l.s.scale.set(4.2 * k, 1.31 * k, 1); n.l.s.position.y = id === 'ceo' ? 3.75 : 3.4 + k * .6; } r.render(S, cam); if (busy) ask();
    };
    const block = () => { const p = me.position; for (const c of col) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || .01; if (d < c.r) { const k = c.r / d, tx = -dz / d * .06, tz = dx / d * .06; p.x = c.x + dx * k + tx; p.z = c.z + dz * k + tz; } } p.x = Math.max(-19, Math.min(19, p.x)); p.z = Math.max(-14.8, Math.min(14.8, p.z)); };
    const ask = () => { if (!raf && run) raf = requestAnimationFrame(frame); };
    const wake = () => { dirty = true; ask(); };
    /* fare, dokunma, klavye */
    const ptr = new Map(); let moved = 0, pinch = 0;
    cv.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; cv.setPointerCapture(e.pointerId); pinch = 0; });
    cv.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { yaw -= dx * .006; pitch = Math.max(.25, Math.min(1.25, pitch + dy * .005)); wake(); } });
    const zoom = k => { dist = Math.max(8, Math.min(34, dist * k)); wake(); };
    const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const up = e => { const had = ptr.delete(e.pointerId); if (!had || e.type === 'pointercancel' || moved > 6) return; const b = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.intersectObjects(pick, true)[0]; if (h) return go(h.object.userData.agent); const v = new T.Vector3(); if (ray.ray.intersectPlane(plane, v)) { goal = { x: Math.max(-19, Math.min(19, v.x)), z: Math.max(-14.8, Math.min(14.8, v.z)) }; goalAgent = null; wake(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : .92); }, { passive: false });
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    addEventListener('keydown', e => { if (typing(e) || !run || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { if (k[0] === 'a' && k.length > 1 && e.target !== document.body && e.target !== cv) return; keys[k] = 1; e.preventDefault(); wake(); } });
    addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
    const go = id => { const n = N[id]; goal = { x: n.p.position.x, z: n.p.position.z }; goalAgent = id; if (reduce.matches) { goal = goalAgent = null; on.open(id); } else wake(); };
    new ResizeObserver(size).observe(cv); size();
    return {
      setTheme, go, zoom,
      turn: k => { yaw += k; wake(); },
      active: v => { run = v; if (v) { size(); lastT = 0; wake(); } },
      set: (id, st) => {
        const n = N[id]; n.work = !!st.work; paintLabel(n.l, n.a.name, st.sub, st.work ? 'work' : '');
        const pl = st.meeting ? 'seat' : 'home'; if (pl !== n.place) { n.place = pl; n.path = pl === 'seat' ? [n.side, n.seat] : [n.side, n.home]; }
        const key = st.title + st.body + st.work; if (n.sk !== key) { n.sk = key; const g = n.sc.g; g.fillStyle = st.work ? '#ffc933' : '#ffffff'; g.fillRect(0, 0, 352, 202); g.fillStyle = n.a.shirt; g.fillRect(0, 0, 352, 12); g.fillStyle = '#1b2733'; g.textAlign = 'left'; g.font = F(24); wrap(g, st.title, 16, 46, 320, 28, 1); g.font = F(23, 600); wrap(g, st.body, 16, 82, 320, 28, 4); n.sc.t.needsUpdate = true; }
        wake();
      },
      wall: rows => { const g = big.g; g.fillStyle = '#1b2733'; g.fillRect(0, 0, 1024, 384); g.fillStyle = '#ffc933'; g.font = F(44); g.textAlign = 'left'; g.fillText('My AI Money Company', 40, 66); rows.slice(0, 6).forEach((q, i) => { const x = 40 + (i % 3) * 325, y = 140 + Math.floor(i / 3) * 125; g.font = F(28, 600); g.fillStyle = '#b9c7d4'; g.fillText(q[0], x, y, 300); g.font = F(48); g.fillStyle = '#ffffff'; g.fillText(q[1], x, y + 50, 300); }); big.t.needsUpdate = true; wake(); }
    };
  };
})();

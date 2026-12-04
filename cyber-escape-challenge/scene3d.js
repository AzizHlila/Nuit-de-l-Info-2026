const Scene3D = (() => {
  const vide = { set(){}, erreur(){} };
  const box = document.getElementById("ce-scene");
  let r;
  try { r = new THREE.WebGLRenderer({antialias:true}); }
  catch { box.textContent = "3D non disponible sur ce navigateur."; return vide; }
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050814); scene.fog = new THREE.Fog(0x050814, 12, 32);
  const cam = new THREE.PerspectiveCamera(55, 1, .1, 100);
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); box.appendChild(r.domElement);
  scene.add(new THREE.HemisphereLight(0x88aaff, 0x111122, .8));
  const alarme = new THREE.PointLight(0xff3355, 1.5, 30); alarme.position.set(0, 3, 0); scene.add(alarme);
  const grille = new THREE.GridHelper(40, 40, 0x1e90ff, 0x14285a); grille.position.y = -1.5; scene.add(grille);
  const mesh = (g, c, o = {}) => new THREE.Mesh(g, new THREE.MeshStandardMaterial({color:c, ...o}));
  const serveurs = [...Array(6)].map((_, i) => {
    const a = i / 6 * Math.PI * 2, g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.5, 3, 1), 0x1b2755, {metalness:.6, roughness:.4}));
    const leds = [...Array(7)].map((_, k) => { const l = mesh(new THREE.BoxGeometry(1.1, .12, .05), 0xff3355, {emissive:0xff3355}); l.position.set(0, 1.1 - k * .36, -.52); g.add(l); return l; });
    g.position.set(Math.sin(a) * 6, 0, Math.cos(a) * 6); g.rotation.y = a; scene.add(g);
    return {g, leds, a};
  });
  const noyau = mesh(new THREE.IcosahedronGeometry(1.2, 0), 0xff3355, {emissive:0x550011, flatShading:true});
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), new THREE.MeshBasicMaterial({color:0x22d3ee, wireframe:true}));
  scene.add(noyau, cage);
  const pos = new Float32Array(1800).map((_, i) => i % 3 === 1 ? Math.random() * 14 - 1.5 : Math.random() * 30 - 15);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({color:0x4ade80, size:.07})));
  const liens = serveurs.map(s => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([s.g.position, new THREE.Vector3()]), new THREE.LineBasicMaterial({color:0xff3355})); scene.add(l); return l; });
  let n = 0, angle = 0, cible = Math.PI * .8, secousse = 0, glisse = null;
  box.onpointerdown = e => { glisse = e.clientX; box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => { if (glisse !== null) { cible -= (e.clientX - glisse) * .01; glisse = e.clientX; } };
  box.onpointerup = box.onpointercancel = () => glisse = null;
  const taille = () => { r.setSize(box.clientWidth, box.clientHeight); cam.aspect = box.clientWidth / box.clientHeight; cam.updateProjectionMatrix(); };
  new ResizeObserver(taille).observe(box); taille();
  (function boucle(t = 0) {
    angle += (cible - angle) * .04; secousse *= .92;
    cam.position.set(Math.sin(angle) * 13 + Math.sin(t) * secousse, 8, Math.cos(angle) * 13); cam.lookAt(0, 0, 0);
    noyau.rotation.y = t / 900; noyau.position.y = Math.sin(t / 600) * .3; cage.rotation.x = cage.rotation.y = -t / 2500;
    if (n === 6) { noyau.scale.setScalar(1 + Math.sin(t / 200) * .2); }
    else noyau.scale.setScalar(1);
    serveurs.forEach((s, i) => { s.g.position.y = i < n ? Math.sin(t / 500 + i) * .2 + .4 : 0; s.leds.forEach((l, k) => l.visible = Math.sin(t / 180 + k * 1.7 + i) > -.6); });
    for (let i = 1; i < pos.length; i += 3) { pos[i] -= .03; if (pos[i] < -1.5) pos[i] = 12; }
    geo.attributes.position.needsUpdate = true;
    r.render(scene, cam); requestAnimationFrame(boucle);
  })();
  return {
    set(v) {
      n = v; cible = serveurs[v % 6].a + Math.PI * .8;
      serveurs.forEach((s, i) => { const c = i < v ? 0x4ade80 : 0xff3355; s.leds.forEach(l => { l.material.color.set(c); l.material.emissive.set(c); }); liens[i].material.color.set(c); });
      const libre = v === 6; noyau.material.color.set(libre ? 0x4ade80 : 0xff3355); noyau.material.emissive.set(libre ? 0x116633 : 0x550011); alarme.color.set(libre ? 0x4ade80 : 0xff3355);
    },
    erreur() { secousse = 1.2; }
  };
})();

(() => {
const $ = id => document.getElementById(id), jeu = $("ce-game");
let etape, score, fin, horloge;
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
function hud() { $("ce-score").textContent = score; $("ce-step").textContent = etape + "/" + ENIGMES.length; }
function ecran(titre, texte, bouton) {
  jeu.innerHTML = `<div class="ce-card"><h2>${titre}</h2><p>${texte}</p><button>${bouton}</button></div>`;
  jeu.querySelector("button").onclick = demarrer;
}
function demarrer() {
  etape = 0; score = 0; fin = Date.now() + 20 * 60000; clearInterval(horloge); horloge = setInterval(tic, 500);
  Scene3D.set(0); tic(); afficher();
}
function tic() {
  const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  $("ce-time").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  if (!s) { clearInterval(horloge); ecran("⛔ Temps écoulé", "Le pirate garde le contrôle.", "Recommencer"); }
}
function afficher() {
  hud();
  if (etape === ENIGMES.length) { clearInterval(horloge); return ecran("🏆 Serveur libéré !", "Score final : " + score + " points.", "Rejouer"); }
  const e = ENIGMES[etape];
  jeu.innerHTML = `<form class="ce-card"><div class="ce-tag">Pare-feu ${etape + 1} · ${e.cat}</div><h2>${e.t}</h2><p>${e.q}</p><pre></pre>
  <input aria-label="Votre réponse" placeholder="Votre réponse" autocomplete="off" spellcheck="false" required>
  <button>Vérifier</button><button type="button" id="ce-hint">Indice (-50)</button><p id="ce-msg" role="status"></p></form>`;
  jeu.querySelector("pre").textContent = e.code;
  const form = jeu.querySelector("form"), msg = $("ce-msg"); let aide = false, occupe = false;
  $("ce-hint").onclick = () => { if (!aide) { aide = true; score -= 50; hud(); } msg.textContent = "💡 " + e.hint; };
  form.onsubmit = async ev => {
    ev.preventDefault(); if (occupe) return; occupe = true;
    let v = form.querySelector("input").value.trim(); if (!e.exact) v = v.toUpperCase().replace(/\s+/g, "");
    const ok = e.pwn ? /^[ -~]{12}NEPO$/.test(v) : await sha(v) === e.rep;
    if (!form.isConnected) return; occupe = false;
    if (ok) { score += 200; etape++; Scene3D.set(etape); afficher(); }
    else { score -= 20; hud(); Scene3D.erreur(); msg.textContent = "❌ Accès refusé (-20)"; form.classList.remove("bad"); void form.offsetWidth; form.classList.add("bad"); }
  };
}
ecran("Mission", "6 pare-feu : cryptographie, forensics, réseau, web, reverse et pwn. +200 par réussite, -20 par erreur, -50 par indice.", "Lancer la mission");
})();

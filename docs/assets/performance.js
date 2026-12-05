// Synthèse : performance du portefeuille contre l'indice (data/performance.json, écrit par run_hebdo.py).
(() => {
  const zone = document.getElementById("performance");
  if (!zone) return;
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const lire = (s) => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
  const court = (s) => { const d = lire(s); return `${d.getDate()} ${MOIS[d.getMonth()]}`; };
  const nf = (x, d = 2) => x.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(100 * x)) + " %";

  function graphique(h) {
    const W = zone.clientWidth || 760, H = 260, g = 44, d = 12, haut = 12, bas = 28;
    const vals = h.flatMap((p) => [p[1], p[2]]);
    let min = Math.min(...vals), max = Math.max(...vals);
    const marge = Math.max((max - min) * 0.15, 0.5); min -= marge; max += marge;
    const x = (i) => g + (i / Math.max(h.length - 1, 1)) * (W - g - d);
    const y = (v) => haut + (1 - (v - min) / (max - min)) * (H - haut - bas);
    const ligne = (k) => h.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
    const pas = (max - min) / 4;
    const graduations = [0, 1, 2, 3, 4].map((k) => min + k * pas);
    const nbx = Math.min(6, h.length);
    const ix = [...new Set(Array.from({ length: nbx }, (_, k) => Math.round((k * (h.length - 1)) / Math.max(nbx - 1, 1))))];
    return `<svg width="${W}" height="${H}" role="img" aria-label="Portefeuille et indice en base 100 sur la période choisie">
      ${graduations.map((v) => `<line x1="${g}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>
        <text x="${g - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${nf(v, 1)}</text>`).join("")}
      ${ix.map((i, k) => `<text x="${x(i)}" y="${H - 8}" text-anchor="${k === 0 ? "start" : k === ix.length - 1 ? "end" : "middle"}" font-size="11" fill="var(--text-muted)">${court(h[i][0])}</text>`).join("")}
      <path d="${ligne(2)}" fill="none" stroke="#A99DA6" stroke-width="2"/>
      <path d="${ligne(1)}" fill="none" stroke="var(--bordeaux)" stroke-width="2"/>
      <line id="perf-curseur" y1="${haut}" y2="${H - bas}" stroke="var(--text-muted)" stroke-dasharray="3 3" visibility="hidden"/>
      <rect x="${g}" y="0" width="${W - g - d}" height="${H}" fill="transparent" id="perf-zone"/>
    </svg>`;
  }


  // Attribution de la dernière semaine par secteur (Brinson : allocation + sélection).
  // L'indice recalculé à partir de ses valeurs ne colle pas exactement à l'indice officiel :
  // la différence est affichée à part pour que le total retombe sur l'écart publié.
  function attributionHtml(p) {
    const s = p.semaine;
    if (!s || !s.attribution || !s.attribution.length) return "";
    const pts = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(100 * x)) + " pt";
    const lignes = s.attribution.slice().sort((a, b) => (b.allocation + b.selection) - (a.allocation + a.selection));
    const somme = lignes.reduce((t, a) => t + a.allocation + a.selection, 0);
    const ecart = p.performances.semaine.ecart, residu = ecart - somme;
    return `<h3 class="attr-titre">D'où vient l'écart de la semaine (${court(s.du)} - ${court(s.au)})</h3>
      <table class="perf-table attr"><thead><tr><th>Secteur</th><th class="num">Poids ptf / indice</th><th class="num">Perf. ptf / indice</th><th class="num">Allocation</th><th class="num">Sélection</th><th class="num">Total</th></tr></thead><tbody>
      ${lignes.map((a) => `<tr><td>${a.secteur}</td><td class="num">${nf(100 * a.poids_portefeuille, 1)} / ${nf(100 * a.poids_indice, 1)} %</td><td class="num">${pct(a.rendement_portefeuille)} / ${pct(a.rendement_indice)}</td><td class="num">${pts(a.allocation)}</td><td class="num">${pts(a.selection)}</td><td class="num"><b>${pts(a.allocation + a.selection)}</b></td></tr>`).join("")}
      <tr><td colspan="5">Écart entre l'indice recalculé et l'indice officiel</td><td class="num">${pts(residu)}</td></tr>
      <tr class="attr-total"><td colspan="5"><b>Écart avec l'indice</b></td><td class="num"><b>${pts(ecart)}</b></td></tr>
      </tbody></table>
      <p class="note">Allocation : effet d'avoir plus ou moins de poids que l'indice dans un secteur. Sélection : effet des titres choisis à l'intérieur du secteur. Calcul sur les poids du début de semaine, cours hors dividendes. L'indice recalculé utilise les poids du 31/10 ajustés des cours : il ne reproduit pas exactement l'indice officiel, d'où la ligne d'écart.</p>`;
  }

  fetch("data/performance.json")
    .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
    .then((p) => {
      const H0 = p.historique;
      // un seul point (jour du lancement) : rien à tracer, on annonce le premier affichage
      if (H0.length < 2) {
        const v = lire(p.lancement); v.setDate(v.getDate() + 7);
        const vl = document.getElementById("b-vl"), rel = document.getElementById("b-rel");
        if (vl) vl.textContent = nf(p.vl);
        if (rel) rel.textContent = pct(0);
        const jour = `${v.getDate()} ${MOIS[v.getMonth()]}`;
        zone.innerHTML = `<div class="placeholder">Portefeuille lancé le ${court(p.lancement)} à la clôture (base 100).<br>La courbe et les performances face à l'indice s'afficheront à partir du vendredi ${jour}, après la clôture.</div>`;
        return;
      }
      const fin = lire(H0[H0.length - 1][0]);
      const PERIODES = [["sem", "1 sem."], ["mois", "1 mois"], ["trim", "3 mois"], ["tout", "Depuis le lancement"]];
      const debutPeriode = (k) => {
        if (k === "tout") return lire(H0[0][0]);
        const d = new Date(fin);
        if (k === "sem") d.setDate(d.getDate() - 7); else d.setMonth(d.getMonth() - (k === "mois" ? 1 : 3));
        return d;
      };
      // une période n'est proposée que si l'historique remonte assez loin
      const dispo = (k) => k === "tout" || lire(H0[0][0]) <= debutPeriode(k);
      // on part du dernier point disponible à la date de début, rebasé à 100
      const fenetre = (k) => {
        const d0 = debutPeriode(k);
        let i0 = 0;
        H0.forEach((q, i) => { if (lire(q[0]) <= d0) i0 = i; });
        const t = H0.slice(i0), b1 = t[0][1], b2 = t[0][2];
        return k === "tout" ? t : t.map((q) => [q[0], (100 * q[1]) / b1, (100 * q[2]) / b2]);
      };
      let periode = "tout", h = fenetre(periode);
      const lp = p.performances.lancement;
      // bandeau
      const vl = document.getElementById("b-vl"), rel = document.getElementById("b-rel");
      if (vl) vl.textContent = nf(p.vl);
      if (rel) rel.textContent = pct(lp.ecart);
      const lignes = [["Semaine", p.performances.semaine], ["Un mois", p.performances.mois], ["Depuis le lancement", lp]];
      zone.innerHTML = `
        <div class="perf-entete">
          <div class="legend"><span><i style="background:var(--bordeaux)"></i>Portefeuille</span><span><i style="background:#A99DA6"></i>Indice (Net TR, USD)</span></div>
          <div class="periodes" role="group" aria-label="Période du graphique">
            ${PERIODES.map(([k, nom]) => `<button type="button" data-p="${k}"${k === periode ? ' aria-pressed="true"' : ""}${dispo(k) ? "" : " disabled"}>${nom}</button>`).join("")}
          </div>
        </div>
        <div id="perf-graphe"></div>
        <table class="perf-table"><thead><tr><th></th><th class="num">Portefeuille</th><th class="num">Indice</th><th class="num">Écart</th></tr></thead><tbody>
        ${lignes.map(([nom, x]) => `<tr><td>${nom}<small>depuis le ${court(x.depuis)}</small></td><td class="num">${pct(x.portefeuille)}</td><td class="num">${pct(x.indice)}</td><td class="num"><b>${pct(x.ecart)}</b></td></tr>`).join("")}
        </tbody></table>
        ${attributionHtml(p)}
        <p class="note">Valeurs au ${court(p.maj)} ; base 100 au ${court(p.lancement)}, ou au début de la période choisie sur le graphique. ${p.methode}</p>`;
      const box = document.getElementById("perf-graphe");
      const dessiner = () => {
        box.innerHTML = graphique(h);
        const svg = box.querySelector("svg"), zoneSvg = box.querySelector("#perf-zone"), curseur = box.querySelector("#perf-curseur");
        let tip = document.querySelector(".tooltip");
        if (!tip) { tip = document.createElement("div"); tip.className = "tooltip"; document.body.appendChild(tip); }
        zoneSvg.addEventListener("mousemove", (e) => {
          const r = svg.getBoundingClientRect(), W = r.width;
          const i = Math.max(0, Math.min(h.length - 1, Math.round(((e.clientX - r.left - 44) / (W - 56)) * (h.length - 1))));
          const xi = 44 + (i / Math.max(h.length - 1, 1)) * (W - 56);
          curseur.setAttribute("x1", xi); curseur.setAttribute("x2", xi); curseur.setAttribute("visibility", "visible");
          tip.innerHTML = `<b>${court(h[i][0])}</b><br>Portefeuille ${nf(h[i][1])}<br>Indice ${nf(h[i][2])}`;
          tip.style.display = "block"; tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY + 14 + "px";
        });
        zoneSvg.addEventListener("mouseleave", () => { tip.style.display = "none"; curseur.setAttribute("visibility", "hidden"); });
      };
      dessiner();
      zone.querySelectorAll(".periodes button").forEach((b) => b.addEventListener("click", () => {
        periode = b.dataset.p; h = fenetre(periode);
        zone.querySelectorAll(".periodes button").forEach((x) => x.removeAttribute("aria-pressed"));
        b.setAttribute("aria-pressed", "true");
        dessiner();
      }));
      window.addEventListener("resize", dessiner);
    })
    .catch(() => {
      zone.innerHTML = '<div class="placeholder">Base 100 au 27/11/2026. La courbe apparaîtra après le premier rebalancement.</div>';
    });
})();

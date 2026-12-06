/* JEDIZ — interazioni. Nessuna dipendenza. */
/* testi tradotti: la pagina li passa in window.JDZ_T (solo nelle lingue diverse dall'italiano) */
const tx = (k, it) => (window.JDZ_T && window.JDZ_T[k]) || it;
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  /* menu mobile */
  const btn = $(".menu-btn"), nav = $("#nav");
  if (btn && nav) {
    const set = (open) => { nav.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); btn.textContent = open ? tx("close", "Chiudi") : tx("menu", "Menu"); document.body.classList.toggle("menu-open", open); };
    btn.addEventListener("click", () => set(!nav.classList.contains("open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { set(false); btn.focus(); } });
    $$("a", nav).forEach((a) => a.addEventListener("click", () => set(false)));
  }

  /* date scadute: se la pagina è più vecchia della data, nasconde la "prossima data" */
  const today = new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
  $$("[data-expires]").forEach((el) => {
    if (el.dataset.expires >= today) return;
    if (el.hasAttribute("data-keep")) { el.classList.remove("is-next"); el.querySelectorAll(".tag").forEach((t) => t.remove()); }
    else el.hidden = true;
  });

  /* ---------- player ---------- */
  const root = $("[data-player]");
  const mini = $("[data-mini]");
  if (root) {
    const data = JSON.parse($("[data-tracks]", root).textContent);
    const tracks = data.tracks, rels = data.rels;
    let curRel = 0;
    const audio = new Audio();
    audio.preload = "none";
    let i = 0, seeking = false, visible = true;
    const el = {
      title: $("[data-title]", root), kind: $("[data-kind]", root), cur: $("[data-cur]", root), dur: $("[data-dur]", root),
      seek: $("[data-seek]", root), msg: $("[data-msg]", root), rows: $$(".track", root),
      mTitle: $("[data-mini-title]"), mBar: $("[data-mini-bar]"),
    };
    const fmt = (s) => { if (!isFinite(s)) return "0:00"; s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
    const playing = () => !audio.paused && !audio.ended;
    const paint = () => {
      const on = playing();
      root.classList.toggle("is-playing", on);
      mini && mini.classList.toggle("is-playing", on);
      $("[data-play]", root).setAttribute("aria-label", on ? tx("pause", "Pausa") : tx("play", "Riproduci"));
      showMini();
    };
    const load = (n, autoplay) => {
      i = (n + tracks.length) % tracks.length;
      const t = tracks[i];
      el.title.textContent = t.title;
      if (t.r !== curRel) setRel(t.r);
      el.kind.textContent = t.preview ? tx("preview", "Anteprima 30″") : "";
      el.rows.forEach((r, k) => r.setAttribute("aria-current", k === i));
      const sc = $(".tracks-scroll", root), row = el.rows[i];
      if (sc && row && sc.scrollHeight > sc.clientHeight + 4) { const top = row.offsetTop - sc.offsetTop; if (top < sc.scrollTop || top > sc.scrollTop + sc.clientHeight - 48) sc.scrollTo({ top: top - 60, behavior: "smooth" }); }
      el.dur.textContent = t.preview ? "0:30" : t.duration;
      el.cur.textContent = "0:00"; el.seek.value = 0; el.seek.style.setProperty("--p", "0%");
      el.msg.textContent = "";
      if (el.mTitle) el.mTitle.textContent = t.title + (t.feat ? ` — feat. ${t.feat}` : "");
      if (!t.src) { el.msg.textContent = tx("noAudio", "Audio non ancora caricato per questo brano."); audio.removeAttribute("src"); paint(); return; }
      audio.src = t.src;
      store.set("jdz-player", { i, t: 0 });
      if (autoplay) audio.play().catch(onError);
    };
    const setRel = (r) => {
      curRel = r;
      $$("[data-cover]", root).forEach((c) => { c.hidden = +c.dataset.cover !== r; });
      const R = rels[r];
      $("[data-rtype]", root).textContent = R.type;
      $("[data-rdate]", root).textContent = R.date;
      const box = $("[data-rlinks]", root);
      box.replaceChildren(...R.links.map((l) => { const a = document.createElement("a"); a.className = "link-arrow ext"; a.href = l.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = l.label; return a; }));
    };
    const onError = () => { el.msg.textContent = tx("playErr", "Riproduzione non disponibile qui. Ascolta il brano sulle piattaforme qui sotto."); paint(); };
    const toggle = () => {
      if (!audio.src) { load(i, true); return; }
      if (playing()) audio.pause(); else audio.play().catch(onError);
    };
    $("[data-play]", root).addEventListener("click", toggle);
    $("[data-prev]", root).addEventListener("click", () => load(audio.currentTime > 3 ? i : i - 1, true));
    $("[data-next]", root).addEventListener("click", () => load(i + 1, true));
    el.rows.forEach((r) => r.addEventListener("click", () => { const n = +r.dataset.i; if (n === i && audio.src) toggle(); else load(n, true); }));
    audio.addEventListener("play", paint);
    audio.addEventListener("pause", paint);
    audio.addEventListener("error", () => { if (audio.src) onError(); });
    audio.addEventListener("ended", () => { if (i < tracks.length - 1) load(i + 1, true); else paint(); });
    audio.addEventListener("loadedmetadata", () => { el.dur.textContent = fmt(audio.duration); });
    audio.addEventListener("timeupdate", () => {
      if (seeking || !audio.duration) return;
      const p = audio.currentTime / audio.duration;
      el.seek.value = Math.round(p * 1000); el.seek.style.setProperty("--p", p * 100 + "%");
      el.cur.textContent = fmt(audio.currentTime);
      if (el.mBar) el.mBar.style.width = p * 100 + "%";
    });
    el.seek.addEventListener("input", () => { seeking = true; el.seek.style.setProperty("--p", el.seek.value / 10 + "%"); if (audio.duration) el.cur.textContent = fmt((el.seek.value / 1000) * audio.duration); });
    el.seek.addEventListener("change", () => { if (audio.duration) audio.currentTime = (el.seek.value / 1000) * audio.duration; seeking = false; });

    /* mini player: appare quando il lettore principale esce dallo schermo */
    const showMini = () => { if (!mini) return; const on = (playing() || (audio.src && audio.currentTime > 0)) && !visible; mini.classList.toggle("show", !!on); mini.setAttribute("aria-hidden", !on); };
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; showMini(); }).observe(root);
    if (mini) {
      $("[data-mini-play]", mini).addEventListener("click", toggle);
      $("[data-mini-close]", mini).addEventListener("click", () => { audio.pause(); mini.classList.remove("show"); });
    }
    document.addEventListener("jdz:pause-audio", () => audio.pause());
    const saved = store.get("jdz-player");
    if (saved && tracks[saved.i]) load(saved.i, false); else load(0, false);
  }

  /* ---------- video: carica YouTube solo al click ---------- */
  $$("[data-yt]").forEach((a) => a.addEventListener("click", (e) => {
    const id = a.dataset.yt, frame = a.closest(".vframe");
    if (!frame) return;
    e.preventDefault();
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    f.title = a.getAttribute("aria-label") || "Video";
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    frame.replaceChildren(f);
  }));

  /* ---------- TikTok: il lettore ufficiale si carica solo al click ---------- */
  $$("[data-tt]").forEach((a) => a.addEventListener("click", (e) => {
    const id = a.dataset.tt, frame = a.closest(".vframe");
    if (!frame) return;
    e.preventDefault();
    const f = document.createElement("iframe");
    f.src = `https://www.tiktok.com/player/v1/${encodeURIComponent(id)}?autoplay=1&music_info=0&description=0&rel=0`;
    f.title = a.getAttribute("aria-label") || "TikTok";
    f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    f.allowFullscreen = true;
    const card = frame.closest(".ep"); if (card) card.classList.add("playing");
    frame.replaceChildren(f);
    document.dispatchEvent(new CustomEvent("jdz:pause-audio"));
  }));

  /* un solo video alla volta; mette in pausa il player musicale */
  $$("video").forEach((vd) => vd.addEventListener("play", () => {
    $$("video").forEach((o) => { if (o !== vd) o.pause(); });
    document.dispatchEvent(new CustomEvent("jdz:pause-audio"));
  }));

  /* ---------- filtri ---------- */
  $$("[data-filter]").forEach((g) => {
    const list = $(`[data-filterable="${g.dataset.filter}"]`);
    if (!list) return;
    g.addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      $$("[data-f]", g).forEach((x) => x.setAttribute("aria-pressed", x === b));
      const f = b.dataset.f;
      Array.from(list.children).forEach((it) => { it.hidden = !(f === "*" || it.dataset.cat === f); });
    });
  });

  /* ---------- lightbox ---------- */
  const lb = $("[data-lightbox]");
  if (lb) {
    const items = $$("[data-lb]"); let k = 0, last;
    const show = (n) => { k = (n + items.length) % items.length; const it = items[k]; $("[data-lb-img]", lb).src = it.dataset.lb; $("[data-lb-img]", lb).alt = $("img", it)?.alt || ""; $("[data-lb-cap]", lb).textContent = it.dataset.cap || ""; $("[data-lb-count]", lb).textContent = `${k + 1} / ${items.length}`; };
    const close = () => { lb.hidden = true; document.body.style.overflow = ""; last && last.focus(); };
    items.forEach((it, n) => it.addEventListener("click", () => { last = it; show(n); lb.hidden = false; document.body.style.overflow = "hidden"; $("[data-lb-close]", lb).focus(); }));
    $("[data-lb-close]", lb).addEventListener("click", close);
    lb.addEventListener("click", (e) => { if (e.target === lb || e.target.classList.contains("lb-stage")) close(); });
    document.addEventListener("keydown", (e) => { if (lb.hidden) return; if (e.key === "Escape") close(); if (e.key === "ArrowRight") show(k + 1); if (e.key === "ArrowLeft") show(k - 1); });
  }

  /* ---------- copia email ---------- */
  $$("[data-copy]").forEach((b) => b.addEventListener("click", () => {
    const label = b.textContent;
    const done = () => { b.textContent = tx("copied", "Copiato"); setTimeout(() => (b.textContent = label), 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, () => {});
  }));
})();

/* ---------- lettore PDF (pagine come immagini, caricate solo quando servono) ---------- */
(() => {
  const rd = document.querySelector("[data-reader]");
  if (!rd) return;
  const box = rd.querySelector("[data-reader-pages]"), count = rd.querySelector("[data-reader-count]");
  let last, imgs = [];
  const close = () => { rd.hidden = true; document.body.style.overflow = ""; box.innerHTML = ""; last && last.focus(); };
  const upd = () => { const top = box.scrollTop + box.clientHeight / 3; let k = 0; imgs.forEach((im, i) => { if (im.offsetTop <= top) k = i; }); count.textContent = `${k + 1} / ${imgs.length}`; };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-reader-open]");
    if (!b) return;
    e.preventDefault(); last = b;
    let pages = []; try { pages = JSON.parse(b.dataset.pages); } catch (_) { return; }
    const start = Math.min(+b.dataset.start || 0, pages.length - 1);
    rd.querySelector("[data-reader-title]").textContent = b.dataset.title || "";
    rd.querySelector("[data-reader-pdf]").href = b.dataset.pdf;
    box.innerHTML = pages.map((src, i) => `<img src="${src}" alt="${tx("page", "Pagina")} ${i + 1}" loading="${Math.abs(i - start) < 2 ? "eager" : "lazy"}" decoding="async" width="1100" height="1556">`).join("");
    imgs = [...box.querySelectorAll("img")];
    rd.hidden = false; document.body.style.overflow = "hidden";
    requestAnimationFrame(() => { box.scrollTop = imgs[start].offsetTop - 20; upd(); rd.querySelector("[data-reader-close]").focus(); });
  });
  box.addEventListener("scroll", upd, { passive: true });
  rd.querySelector("[data-reader-close]").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (!rd.hidden && e.key === "Escape") close(); });
})();

/* ---------- Novità: frecce del carosello ---------- */
(() => {
  const tr = document.querySelector("[data-news-track]");
  if (!tr) return;
  const btns = [...document.querySelectorAll("[data-news]")];
  const upd = () => { btns[0].disabled = tr.scrollLeft < 8; btns[1].disabled = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 8; };
  btns.forEach((b) => b.addEventListener("click", () => { const card = tr.firstElementChild; tr.scrollBy({ left: +b.dataset.news * ((card ? card.offsetWidth : 300) + 16), behavior: "smooth" }); }));
  tr.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
})();

/* selettore lingua: si chiude cliccando fuori o con Esc */
(() => {
  const sw = document.querySelector(".lang-sw");
  if (!sw) return;
  document.addEventListener("click", (e) => { if (sw.open && !sw.contains(e.target)) sw.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sw.open) { sw.open = false; sw.querySelector("summary").focus(); } });
})();

/* ---------- vinile: avanzamento, modulo di prenotazione, pulsante fisso ---------- */
(() => {
  const form = document.querySelector("[data-vform]");
  const prog = document.querySelector("[data-progress]");
  const sticky = document.querySelector("[data-v-sticky]");
  if (!form && !prog && !sticky) return;
  // eventi per un eventuale sistema di statistiche: nessun dato personale, nessun tracker installato.
  // Chi vorrà collegarne uno ascolta "jdz:track" su document.
  const track = (name, data = {}) => document.dispatchEvent(new CustomEvent("jdz:track", { detail: { name, ...data } }));
  track("vinyl_page_view");
  document.querySelectorAll("[data-track]").forEach((a) => a.addEventListener("click", () => track(a.dataset.track, { where: a.dataset.where || "" })));
  const eur = (n) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

  /* avanzamento letto da un endpoint (solo con progress.source = "api"): JSON { raised, backers, copies_reserved, updated } */
  if (prog && prog.dataset.endpoint) {
    const set = (k, v) => { const el = prog.querySelector(`[data-v="${k}"]`); if (el) el.textContent = v; };
    const target = +prog.dataset.target || 0, edition = +prog.dataset.edition || 0;
    fetch(prog.dataset.endpoint, { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        const num = (x) => (typeof x === "number" && isFinite(x) ? x : null);
        const raised = num(d.raised), backers = num(d.backers), copies = num(d.copies_reserved);
        if (raised != null) set("raised", eur(raised));
        if (backers != null) set("backers", String(backers));
        if (copies != null && edition) set("left", `${Math.max(0, edition - copies)} / ${edition}`);
        if (raised != null && target) {
          const pct = Math.round((raised / target) * 100);
          set("pct", pct + "%");
          const bar = prog.querySelector('[data-v="bar"]');
          bar.style.setProperty("--p", Math.min(pct, 100) + "%");
          const pb = bar.parentNode; pb.setAttribute("aria-valuenow", Math.min(pct, 100)); pb.setAttribute("aria-valuetext", pct + "%");
        }
        if (d.updated) set("note", `Dati aggiornati al ${String(d.updated).slice(0, 10).split("-").reverse().join(".")}.`);
      })
      .catch(() => set("note", "Le cifre non sono disponibili in questo momento. Riprova più tardi."));
  }

  /* pulsante fisso (mobile): compare dopo il primo schermo, sparisce quando il modulo è visibile */
  if (sticky && "IntersectionObserver" in window) {
    const hero = document.querySelector(".v-hero .v-cta") || document.querySelector(".v-hero"), target = document.getElementById("prenota");
    let heroIn = true, formIn = false;
    const upd = () => sticky.classList.toggle("show", !heroIn && !formIn);
    sticky.hidden = false;
    new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; upd(); }).observe(hero);
    if (target) new IntersectionObserver(([e]) => { formIn = e.isIntersecting; upd(); }, { rootMargin: "0px 0px -20% 0px" }).observe(target);
  }

  if (!form) return;
  const rewards = JSON.parse(form.querySelector("[data-rewards]").textContent);
  const $f = (n) => form.elements[n];
  const msg = form.querySelector("[data-msg]"), errBox = form.querySelector("[data-errors]");
  const btn = form.querySelector("[data-submit]"), btnLabel = btn.textContent;
  const copiesField = form.querySelector("[data-copies-field]");
  const ship = form.dataset.ship === "" ? null : +form.dataset.ship;
  const started = Date.now();
  let sending = false, sent = false;
  const reward = () => { const id = (form.querySelector('[name="reward"]:checked') || $f("reward")).value; return rewards.find((r) => r.id === id) || rewards[0]; };
  const copies = () => (reward().copies ? Math.max(1, parseInt($f("copies").value, 10) || 1) : 1);
  const total = () => {
    const r = reward();
    copiesField.hidden = !r.copies;
    form.querySelector("[data-total]").textContent = eur(r.price * copies());
    form.querySelector("[data-total-ship]").textContent = r.shipping ? (ship != null ? `+ ${eur(ship)} spedizione` : "+ spedizione") : "";
  };
  form.addEventListener("input", total);
  form.addEventListener("change", (e) => { if (e.target.name === "reward") track("vinyl_reward_select", { reward: e.target.value }); total(); });
  // "Scegli" su una ricompensa: la seleziona nel modulo
  document.querySelectorAll("[data-reward]").forEach((a) => a.addEventListener("click", () => {
    const r = form.querySelector(`[name="reward"][value="${a.dataset.reward}"]`);
    if (r && r.type === "radio") { r.checked = true; total(); }
    track("vinyl_reward_select", { reward: a.dataset.reward });
  }));
  total();

  const max = +$f("copies").max || 1;
  const checks = [
    ["name", () => ($f("name").value.trim().length >= 2 ? "" : "Scrivi il tuo nome.")],
    ["email", () => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($f("email").value.trim()) ? "" : "Controlla l'indirizzo email.")],
    ["copies", () => { if (!reward().copies) return ""; const n = Number($f("copies").value); return Number.isInteger(n) && n >= 1 && n <= max ? "" : `Indica un numero di copie tra 1 e ${max}.`; }],
    ["privacy", () => ($f("privacy").checked ? "" : "Serve la presa visione dell'informativa privacy.")],
  ];
  const errEl = (n) => document.getElementById(`v-${n}-e`);
  const validate = () => {
    const errs = [];
    checks.forEach(([n, fn]) => { const m = fn(); const el = $f(n); el.setAttribute("aria-invalid", m ? "true" : "false"); errEl(n).textContent = m; if (m) errs.push([n, m]); });
    return errs;
  };
  // gli errori si aggiornano mentre si scrive (non all'uscita dal campo: sposterebbe il pulsante sotto il dito)
  checks.forEach(([n, fn]) => ["input", "change"].forEach((ev) => $f(n).addEventListener(ev, () => { if ($f(n).getAttribute("aria-invalid") !== "true") return; const m = fn(); errEl(n).textContent = m; $f(n).setAttribute("aria-invalid", m ? "true" : "false"); })));

  const done = (text) => {
    sent = true;
    form.hidden = true;
    const box = document.querySelector("[data-done]");
    box.querySelector("[data-done-text]").textContent = text;
    box.hidden = false; box.focus();
  };
  const fail = (text) => { msg.textContent = text; msg.classList.add("is-err"); };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending || sent) return; // niente doppi invii
    msg.textContent = ""; msg.classList.remove("is-err");
    const errs = validate();
    if (errs.length) {
      errBox.innerHTML = `<p>Da sistemare:</p><ul>${errs.map(([n, m]) => `<li><a href="#v-${n}">${m}</a></li>`).join("")}</ul>`;
      errBox.hidden = false; errBox.focus();
      return;
    }
    errBox.hidden = true;
    if ($f("website").value) return; // campo trappola compilato: è un bot
    const r = reward();
    const data = { reward: r.id, name: $f("name").value.trim(), email: $f("email").value.trim(), copies: copies(), message: $f("message").value.trim(), privacy: true, website: "", elapsed: Date.now() - started };
    const endpoint = form.dataset.endpoint;
    const paying = form.dataset.mode === "pagamento";

    if (!endpoint) {
      // nessun servizio di raccolta configurato: si apre l'app di posta con la richiesta scritta. Il sito non salva niente.
      const to = form.dataset.mailto;
      if (!to) return fail("Il modulo non è ancora attivo. Scrivici dai contatti del sito.");
      const body = [`Vorrei prenotare: ${r.title} (${eur(r.price)})`, r.copies ? `Copie: ${data.copies}` : "", `Nome: ${data.name}`, `Email: ${data.email}`, data.message ? `\nMessaggio:\n${data.message}` : "", "\nPrenotazione non vincolante dal sito jedizmusic.com/vinile."].filter(Boolean).join("\n");
      track("vinyl_preorder_submit", { reward: r.id, copies: data.copies, channel: "email" });
      sent = true; btn.disabled = true;
      location.href = `mailto:${to}?subject=${encodeURIComponent(`Prenotazione vinile ${form.dataset.album}`)}&body=${encodeURIComponent(body)}`;
      return setTimeout(() => done("Si è aperta la tua app di posta con la richiesta già scritta. La prenotazione arriva quando premi Invia. Se non si è aperto niente, scrivici a " + to + "."), 400);
    }

    sending = true; btn.disabled = true; btn.textContent = paying ? "Un attimo…" : "Invio…";
    if (paying) track("vinyl_checkout_start", { reward: r.id, copies: data.copies });
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({}));
      if (res.ok && paying && out.url && /^https:\/\//.test(out.url)) { location.href = out.url; return; } // checkout esterno sicuro
      if (res.ok && !paying) { track("vinyl_preorder_submit", { reward: r.id, copies: data.copies, channel: "form" }); return done(out.message || "Prenotazione ricevuta. Ti scriviamo quando si apre il pagamento."); }
      if (res.status === 409) return done(out.message || "Abbiamo già una prenotazione con questa email. Per cambiarla, rispondi alla mail di conferma.");
      if (res.status === 429) return fail("Troppi tentativi in poco tempo. Riprova tra qualche minuto.");
      fail(out.error || "Qualcosa non ha funzionato. Riprova, oppure scrivici dai contatti.");
    } catch {
      fail("Connessione non riuscita. Controlla la rete e riprova.");
    } finally {
      sending = false;
      if (!sent) { btn.disabled = false; btn.textContent = btnLabel; }
    }
  });
})();

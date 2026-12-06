# Vinile — cosa manca per raccogliere prenotazioni e pagamenti

Questa nota descrive come attivare la raccolta vera della pagina `/vinile/`. **Niente di quanto descritto qui è attivo**: nel repository non c'è nessuna funzione server, nessun database e nessuna chiave. Va fatto solo dopo l'ok di Elia, un passo alla volta.

## Com'è oggi

- Sito statico (Cloudflare Pages), nessun backend, nessun pagamento, nessuno strumento di statistiche.
- `content/vinile.json` → `status: "bozza"`: la pagina esiste ma ha `noindex`, non è nella sitemap e non è nel menu. Si vede solo da chi ha il link.
- `model: "interesse"`, `form.endpoint` vuoto → il modulo **apre l'app di posta** di chi prenota con la richiesta già scritta, indirizzata a `form.email`. Il sito non riceve né salva dati. Funziona subito, senza configurare niente.
- `progress.source: "nessuna"` → la sezione Obiettivo mostra "—" e dice che la raccolta non è aperta. Nessuna cifra inventata.

## Passo 1 — Raccolta di interesse con un modulo vero (facoltativo)

Serve solo se la mail non basta (es. per contare le prenotazioni in automatico).

**Opzione consigliata: Cloudflare Pages Function + D1** (stesso account del sito, piano gratuito sufficiente).

1. Verificare in Cloudflare → Pages → progetto → Settings → Build la *root directory*: le Functions vanno nella cartella `functions/` **dentro** quella root (`jediz-sito/functions/` se la root è `jediz-sito`, altrimenti `functions/` in cima al repository). [DA VERIFICARE]
2. Creare un database D1 (`vinile`) e collegarlo al progetto Pages come binding `DB`.
3. Tabella:
   ```sql
   CREATE TABLE prenotazioni (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     email TEXT NOT NULL UNIQUE,      -- una prenotazione per email: i doppioni rispondono 409
     name TEXT NOT NULL,
     reward TEXT NOT NULL,
     copies INTEGER NOT NULL,
     message TEXT
   );
   ```
4. Funzione `functions/api/vinile/prenota.js` (schema; da scrivere e provare in anteprima prima di andare online):
   - accetta solo `POST` con JSON `{ reward, name, email, copies, message, privacy, website, elapsed }`;
   - scarta in silenzio se `website` (campo trappola) è pieno o `elapsed` < 3000 ms;
   - rivalida tutto lato server (nome 2–80 caratteri, email valida, `copies` intero tra 1 e `max_copies`, `reward` tra quelle attive, `privacy === true`);
   - limita i tentativi per IP (es. Cloudflare Rate Limiting rule su `/api/vinile/*`), facoltativo Turnstile;
   - `INSERT` → `201 { message }`; email già presente → `409`; troppi tentativi → `429`; errore → `500 { error }`.
5. Funzione `functions/api/vinile/stato.js`: `GET` → `{ raised, backers, copies_reserved, updated }` calcolati da D1 (`raised` = somma prezzo × copie). Solo numeri aggregati, mai nomi o email.
6. In `content/vinile.json`: `form.endpoint: "/api/vinile/prenota"`, `progress.source: "api"`, `progress.endpoint: "/api/vinile/stato"`, `status: "interesse"`.

La pagina gestisce già: validazione, errori per campo, stato di invio, blocco dei doppi invii, risposte 409/429/500, conferma.

**Dati personali**: si raccolgono solo nome, email, copie, messaggio facoltativo. Niente indirizzo finché non serve spedire. Niente newsletter. Prima di aprire serve l'informativa privacy (`legal.privacy_url`): chi è il titolare, perché si raccolgono i dati, per quanto tempo, come chiederne la cancellazione.

## Passo 2 — Pagamento (preordine o tutto-o-niente)

Due strade, da scegliere con Elia:

- **Piattaforma di crowdfunding esterna** (tutto-o-niente gestito da loro): la pagina resta com'è e il pulsante porta alla campagna. Le regole su rimborsi e mancato obiettivo sono quelle della piattaforma.
- **Stripe Checkout via Pages Function** (preordine diretto):
  1. account Stripe, prima in **modalità test**;
  2. chiave segreta solo come *secret* nelle variabili d'ambiente di Cloudflare Pages (`STRIPE_SECRET_KEY`), mai nel repository o nel frontend;
  3. `functions/api/vinile/checkout.js`: riceve lo stesso JSON del modulo, rivalida, crea una Checkout Session con prezzo del vinile + spedizione (raccolta dell'indirizzo dentro Stripe), risponde `{ url }` (https). La pagina reindirizza lì;
  4. webhook `checkout.session.completed` (`functions/api/vinile/webhook.js`, firma verificata con `STRIPE_WEBHOOK_SECRET`) che registra l'ordine in D1 — **l'unica fonte** delle cifre di avanzamento;
  5. pagina di ritorno dopo il pagamento (dove emettere l'evento `vinyl_purchase_complete`);
  6. prove complete in test, poi chiavi di produzione;
  7. in `content/vinile.json`: `model: "preordine"` (o `"tutto_o_niente"`), `payment.checkout_endpoint: "/api/vinile/checkout"`, `status: "attiva"`.

Finché `checkout_endpoint` è vuoto o lo stato non è `attiva`, la pagina **non** mostra nessun pagamento e resta in modalità interesse (il build lo segnala).

## Prima di aprire al pubblico

- [ ] Preventivo definitivo → `goal.target`, `goal.provisional: false`, `product.edition`, `price`, `shipping.price`
- [ ] Colore del disco → `product.color` (e `color_hex` per l'illustrazione)
- [ ] Numerazione → `product.numbered`
- [ ] Immagine del vinile (foto o render dichiarato) → `product.vinyl_image`, `vinyl_image_kind`
- [ ] Divisione lati A/B dallo stampatore → `sides`
- [ ] Stima di consegna → `delivery_estimate`
- [ ] Informativa privacy, condizioni di vendita, spedizioni, rimborsi, regole della campagna → `legal.*`
- [ ] Copertina in locale (oggi la pagina usa quella di Apple Music, come il resto del sito): salvare in `assets/img/covers/` e aggiornare `releases.json`
- [ ] `status` da `bozza` a `interesse` (o `attiva`): la pagina entra in sitemap e perde il `noindex`
- [ ] Facoltativo: link alla campagna in home o nel menu

## Statistiche

Il sito non ha strumenti di statistiche. La pagina emette eventi `jdz:track` su `document` (`vinyl_page_view`, `vinyl_preorder_click`, `vinyl_reward_select`, `vinyl_preorder_submit`, `vinyl_checkout_start`), senza dati personali. Se un giorno si aggiunge uno strumento (meglio senza cookie, es. Cloudflare Web Analytics), basta ascoltare questi eventi, dopo aver aggiornato l'informativa.

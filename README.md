# Check Intolleranza

Web app (funziona da Safari su iPhone) che legge l'etichetta di un prodotto con la fotocamera e dà un bollino
verde / giallo / rosso in base a tre selettori a 5 livelli (Neutrale, Leggermente intollerante, Intollerante, Molto intollerante, Allergico): fruttosio, lattosio, glutine.

- Sotto il 25%: intolleranza ignorata. 25-50%: regole blande. Sopra il 50%: regole strette.
- Tutto gira sul telefono: nessun server, nessuna chiave API. Il profilo resta salvato solo sul dispositivo.
- La lettura del testo usa Tesseract.js (cartella `vendor/`, inclusa).
- Le regole stanno in `rules.js`; i test in `tests/rules.test.js` (`node tests/rules.test.js`).

Strumento di supporto, non sostituisce il parere di un medico o di un dietista.

## Pubblicazione con GitHub Pages
Settings → Pages → Source: "Deploy from a branch" → Branch: main, cartella "/ (root)" → Save.
L'indirizzo compare nella stessa pagina dopo un paio di minuti.

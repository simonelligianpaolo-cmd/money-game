# MONEY GAME — prototipo multiplayer v2

Gioco didattico per un docente e fino a 20 studenti. Il docente usa computer/LIM; gli studenti accedono da smartphone con un codice comune.

## Requisiti e avvio
- Node.js 18 o superiore
- Nella cartella del progetto: `npm install` e poi `npm start`
- Sul computer docente: `http://localhost:3000`
- Per smartphone sulla stessa rete Wi-Fi: aprire `http://IP-DEL-COMPUTER:3000` (abilitare la porta 3000 nel firewall).

Codice demo: `SOLDI`. Il docente seleziona “Pannello docente”; gli studenti inseriscono un nome e selezionano “Entra come studente”.

## Funzioni presenti
- Stanze multiplayer Socket.IO, massimo 20 studenti per partita.
- Pannello docente: avvio, imprevisto, quiz, fase investimenti, mese successivo e conclusione.
- Simulazione su tre mesi, stipendio mensile virtuale, budget e risparmio.
- Eventi con scelte e conseguenze economiche.
- Investimenti simulati con profili di rischio diversi.
- Quiz finanziari con spiegazione delle risposte.
- Portafogli individuali, punti, presenze e diario condiviso.

## Limiti e prossimi sviluppi
È un prototipo da provare in rete locale, non ancora un servizio pubblico pronto per una classe senza supervisione tecnica. Prima della distribuzione online servono hosting HTTPS, stanze e codici sicuri, autenticazione docente, persistenza dati, riconnessione affidabile, blocco delle azioni ripetute, timer automatici, classifica finale più completa, esportazione dei risultati, accessibilità e test di carico. Il server mantiene i dati in memoria: riavviandolo, la partita si azzera.

I rendimenti e i punteggi sono ipotesi esclusivamente didattiche: non sono consigli finanziari né previsioni.

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

const ROOM_CODE = process.env.ROOM_CODE || 'SOLDI';
const MAX_PLAYERS = 20;
const MONTHS = 3;
const START_CASH = 1800;
const MONTHLY_INCOME = 1600;
const players = new Map();
let game = { started:false, finished:false, phase:'In attesa', month:0, event:null, quiz:null, log:[] };

const events = [
 {title:'La tua auto ha bisogno di una riparazione',description:'Un imprevisto mette alla prova il tuo fondo emergenze.',choices:[
  {label:'Riparazione essenziale',cost:350,score:20,feedback:'Hai scelto di risolvere il problema contenendo la spesa.'},
  {label:'Riparazione completa',cost:650,score:10,feedback:'Hai scelto una soluzione più completa, ma più costosa.'},
  {label:'Rimando e uso i mezzi pubblici',cost:90,score:30,feedback:'Hai evitato subito la spesa maggiore, adattando le tue abitudini.'}]},
 {title:'Aumento dei prezzi',description:'Le spese quotidiane sono aumentate. Come reagisci?',choices:[
  {label:'Rivedo il budget e taglio gli sprechi',cost:0,score:35,feedback:'Rivedere il budget è una buona risposta all’inflazione.'},
  {label:'Mantengo tutte le abitudini',cost:220,score:5,feedback:'La comodità resta, ma il bilancio ne risente.'},
  {label:'Uso una parte dei risparmi',cost:100,score:15,feedback:'I risparmi possono aiutare, ma è bene proteggerne una parte.'}]},
 {title:'Hai ricevuto un premio',description:'Arriva un bonus una tantum di 400 €.',choices:[
  {label:'Accantono tutto',gain:400,score:35,feedback:'Hai rafforzato la tua liquidità e il fondo emergenze.'},
  {label:'Spendo 150 € e risparmio il resto',gain:250,score:25,feedback:'Hai trovato un equilibrio tra desideri e obiettivi.'},
  {label:'Spendo tutto',gain:0,score:5,feedback:'Il bonus è finito: valuta sempre prima le priorità.'}]},
 {title:'Un corso per migliorare le tue competenze',description:'Puoi investire nella tua formazione.',choices:[
  {label:'Corso completo',cost:280,score:45,feedback:'La formazione può aumentare le opportunità future.'},
  {label:'Corso online economico',cost:80,score:30,feedback:'Hai scelto una soluzione accessibile per imparare.'},
  {label:'Rinuncio',cost:0,score:5,feedback:'Hai mantenuto liquidità, ma rinunciato a un’opportunità.'}]}
];
const quizBank = [
 {q:'Che cosa misura l’inflazione?',a:['L’aumento generale dei prezzi nel tempo','La crescita dello stipendio di una persona','Il rendimento di un singolo investimento'],correct:0,why:'L’inflazione indica l’aumento generalizzato dei prezzi e riduce il potere d’acquisto della moneta.'},
 {q:'Perché è utile un fondo emergenze?',a:['Per spendere di più ogni mese','Per affrontare spese impreviste senza indebitarsi subito','Per ottenere sempre rendimenti elevati'],correct:1,why:'Una riserva liquida aiuta a gestire gli imprevisti e riduce il rischio di ricorrere a debiti costosi.'},
 {q:'Che cosa significa diversificare un investimento?',a:['Puntare tutto sul prodotto con il rendimento più alto','Distribuire il denaro tra strumenti diversi','Investire solo quando i prezzi salgono'],correct:1,why:'La diversificazione distribuisce il rischio; non lo elimina, ma evita di concentrare tutto su un solo investimento.'},
 {q:'Un prestito a tasso variabile può…',a:['Avere rate che cambiano nel tempo','Non prevedere mai interessi','Essere sempre più conveniente di un tasso fisso'],correct:0,why:'Con un tasso variabile la rata può aumentare o diminuire in base all’indice di riferimento e alle condizioni contrattuali.'},
 {q:'Qual è il modo più corretto di valutare un acquisto a rate?',a:['Guardare solo l’importo della rata','Confrontare costo totale, interessi e condizioni','Scegliere sempre la durata più lunga'],correct:1,why:'La rata da sola non racconta il costo: occorre valutare importo totale dovuto, TAN, TAEG e condizioni.'}
];
function publicState(){return {game,players:[...players.values()].map(p=>({id:p.id,name:p.name,cash:p.cash,savings:p.savings,invested:p.invested,debt:p.debt,score:p.score,connected:p.connected,ready:p.ready,month:p.month,budgetDone:p.budgetDone,quizDone:p.quizDone,eventDone:p.eventDone,investmentValue:p.investmentValue||0,netWorth:p.netWorth||p.cash+p.savings+p.invested-p.debt}))};}
function broadcast(){io.to(ROOM_CODE).emit('state',publicState());}
function addLog(message){game.log.unshift({message,at:Date.now()});game.log=game.log.slice(0,8);}
function playerFor(socket){return players.get(socket.data.playerId);}
function safeNumber(x){const n=Number(x);return Number.isFinite(n)&&n>=0&&n<=10000?n:null;}

io.on('connection',socket=>{
 socket.on('join',({code,name,role})=>{
  if(String(code||'').trim().toUpperCase()!==ROOM_CODE)return socket.emit('errorMessage','Codice partita non valido.');
  if(role==='teacher'){socket.join(ROOM_CODE);socket.data.role='teacher';socket.emit('joined',{role,code:ROOM_CODE});socket.emit('state',publicState());return;}
  if(game.started||game.finished)return socket.emit('errorMessage','La partita è già iniziata o conclusa.');
  if(players.size>=MAX_PLAYERS)return socket.emit('errorMessage','La partita è al completo (20 studenti).');
  const clean=String(name||'').trim().slice(0,24);if(!clean)return socket.emit('errorMessage','Inserisci un nome.');
  const p={id:socket.id,name:clean,cash:START_CASH,savings:0,invested:0,debt:0,score:0,connected:true,ready:false,month:0,budgetDone:false,quizDone:false,eventDone:false};
  players.set(p.id,p);socket.data.role='player';socket.data.playerId=p.id;socket.join(ROOM_CODE);socket.emit('joined',{role:'player',code:ROOM_CODE,id:p.id});broadcast();
 });
 socket.on('ready',()=>{const p=playerFor(socket);if(p){p.ready=true;broadcast();}});
 socket.on('teacherStart',()=>{if(socket.data.role!=='teacher')return;game.started=true;game.phase='Bilancio mensile';game.month=1;addLog('La partita è iniziata.');broadcast();});
 socket.on('teacherPhase',({phase})=>{if(socket.data.role!=='teacher'||!game.started)return;const allowed=['Bilancio mensile','Imprevisto','Investimenti','Quiz finanziario','Riepilogo'];if(allowed.includes(phase)){game.phase=phase;game.event=null;game.quiz=null;broadcast();}});
 socket.on('budgetChoice',data=>{const p=playerFor(socket);if(!p||!game.started||game.phase!=='Bilancio mensile'||p.budgetDone)return;
  const keys=['housing','food','transport','utilities','fun','save'];const vals=keys.map(k=>safeNumber(data[k]));if(vals.some(v=>v===null))return socket.emit('errorMessage','Controlla gli importi inseriti.');
  const total=vals.reduce((a,b)=>a+b,0);if(total>p.cash)return socket.emit('errorMessage','Il totale supera la liquidità disponibile.');
  const [housing,food,transport,utilities,fun,save]=vals;p.cash-=total;p.savings+=save;p.score+=Math.round(save/20);p.budgetDone=true;
  const essential=housing+food+transport+utilities;if(essential>0&&save>=100)p.score+=15;else if(save===0)p.score-=5;
  socket.emit('feedback',`Budget confermato. Hai allocato ${total.toLocaleString('it-IT')} €.`);broadcast();
 });
 socket.on('teacherEvent',()=>{if(socket.data.role!=='teacher'||!game.started)return;const e=events[(game.month-1)%events.length];game.event=e;game.phase='Imprevisto';for(const p of players.values())p.eventDone=false;addLog(`Nuovo imprevisto: ${e.title}`);broadcast();});
 socket.on('chooseEvent',({index})=>{const p=playerFor(socket);if(!p||!game.event||p.eventDone)return;const c=game.event.choices[Number(index)];if(!c)return;if(p.cash<(c.cost||0))return socket.emit('errorMessage','Non hai liquidità sufficiente.');p.cash+=(c.gain||0)-(c.cost||0);p.score+=c.score||0;p.eventDone=true;socket.emit('feedback',c.feedback);broadcast();});
 socket.on('teacherQuiz',()=>{if(socket.data.role!=='teacher'||!game.started)return;const q=quizBank[(game.month-1)%quizBank.length];game.quiz=q;game.event=null;game.phase='Quiz finanziario';for(const p of players.values())p.quizDone=false;broadcast();});
 socket.on('answerQuiz',({index})=>{const p=playerFor(socket);if(!p||!game.quiz||p.quizDone)return;const correct=Number(index)===game.quiz.correct;if(correct)p.score+=50;p.quizDone=true;socket.emit('quizResult',{correct,why:game.quiz.why,score:p.score});broadcast();});
 socket.on('invest',({amount,product})=>{const p=playerFor(socket);if(!p||!game.started||game.phase!=='Investimenti')return;const n=safeNumber(amount);if(n===null||n<=0||n>p.cash)return socket.emit('errorMessage','Importo non valido o liquidità insufficiente.');const rates={deposit:0.01,bonds:0.025,balanced:0.04,equity:0.06};if(!(product in rates))return;p.cash-=n;p.invested+=n;p.score+=Math.round(n/100);p.investmentChoice=product;p.lastInvestment=n;socket.emit('feedback','Investimento simulato registrato. Il risultato verrà calcolato a fine partita.');broadcast();});
 socket.on('teacherNextMonth',()=>{if(socket.data.role!=='teacher'||!game.started)return;if(game.month>=MONTHS){game.phase='Riepilogo';broadcast();return;}game.month++;for(const p of players.values()){p.cash+=MONTHLY_INCOME;p.month=game.month;p.budgetDone=false;p.eventDone=false;p.quizDone=false;}game.phase='Bilancio mensile';game.event=null;game.quiz=null;addLog(`Mese ${game.month}: accredito stipendio di ${MONTHLY_INCOME} €.`);broadcast();});
 socket.on('teacherFinish',()=>{if(socket.data.role!=='teacher')return;game.started=false;game.finished=true;game.phase='Partita conclusa';game.event=null;game.quiz=null;for(const p of players.values()){const rates={deposit:0.01,bonds:0.025,balanced:0.04,equity:0.06};const rate=rates[p.investmentChoice]||0;p.investmentValue=Math.round(p.invested*(1+rate));p.netWorth=p.cash+p.savings+p.investmentValue-p.debt;}addLog('La partita è terminata.');broadcast();});
 socket.on('disconnect',()=>{const p=playerFor(socket);if(p){p.connected=false;broadcast();}});
});
const PORT=process.env.PORT||3000;server.listen(PORT,()=>console.log(`MONEY GAME attivo su http://localhost:${PORT} — codice ${ROOM_CODE}`));

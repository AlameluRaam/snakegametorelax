// Friendsy Snake — Cozy Couch Edition
// No external assets. Audio procedurally generated via WebAudioAPI.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const GRID = 30; // cell size
const COLS = Math.floor(W / GRID);
const ROWS = Math.floor(H / GRID);

// Colors
const COLORS = {
  bgA: "#1a1a1a",
  bgB: "#171717",
  snake: "#e0f3ee",
  snakeHead: "#3ae0c8",
  food: "#52e283",
  obstacle: "#db6b3d",
  boost: "#ffac3d",
  slow: "#3db7ff",
  ghost: "#d86dff",
  mult: "#ff5f7a",
  text: "#f5f5f5",
  grid: "#222"
};

// Game state
let snake, dir, nextDir, food, obstacles, powerUps, running, tickMs, score, high, effects, lastFrame;
let touchStart = null;

// Power-up definitions
const PWR_TYPES = {
  BOOST: "boost",
  SLOW: "slow",
  GHOST: "ghost",
  MULT: "mult"
};
const PWR_INFO = {
  [PWR_TYPES.BOOST]:  { color: COLORS.boost,  dur: 7000, apply:()=>{ tickMs = Math.max(40, tickMs*0.66); },  cleanup:()=>{ tickMs = baseSpeed(); } },
  [PWR_TYPES.SLOW]:   { color: COLORS.slow,   dur: 7000, apply:()=>{ tickMs = tickMs*1.5; },                 cleanup:()=>{ tickMs = baseSpeed(); } },
  [PWR_TYPES.GHOST]:  { color: COLORS.ghost,  dur: 6000, apply:()=>{ effects.ghost = true; },                cleanup:()=>{ effects.ghost = false; } },
  [PWR_TYPES.MULT]:   { color: COLORS.mult,   dur: 8000, apply:()=>{ effects.mult = 2; },                     cleanup:()=>{ effects.mult = 1; } }
};

function baseSpeed(){
  // scaling with snake length
  return Math.max(70, 170 - Math.floor((snake.length-3) * 4));
}

// Audio: lo-fi loop & sfx (procedural)
let audioCtx, loopNode, masterGain;
function initAudio(){
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.15;
  masterGain.connect(audioCtx.destination);
  // Create a simple chord pad loop with 2 oscillators + lowpass
  const tempo = 80; // bpm
  const beat = 60/tempo;
  const loopLen = 8 * beat;
  const now = audioCtx.currentTime + 0.1;

  const chord = [220, 277.18, 329.63]; // A minorish
  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 1200;
  lowpass.Q.value = 0.5;
  lowpass.connect(masterGain);

  // Two slowly detuned oscillators
  chord.forEach((base,i)=>{
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type="sawtooth";
    o.frequency.setValueAtTime(base*(i===1?0.99:1.01), now);
    g.gain.setValueAtTime(0.0001, now);
    // fade in/out with gentle pulsing per bar
    for (let bar=0; bar<64; bar++){
      const t0 = now + bar*loopLen;
      g.gain.linearRampToValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.12/(i+1), t0+beat*2);
      g.gain.linearRampToValueAtTime(0.0001, t0+loopLen);
    }
    o.connect(g); g.connect(lowpass); o.start();
  });

  // mild vinyl crackle via noise
  const bufferSize = 2*audioCtx.sampleRate;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i=0;i<bufferSize;i++){ data[i] = (Math.random()*2-1) * (Math.random()<0.005?0.5:0.02); }
  const noise = audioCtx.createBufferSource();
  noise.buffer = noiseBuffer; noise.loop = true;
  const nGain = audioCtx.createGain(); nGain.gain.value = 0.05;
  noise.connect(nGain).connect(masterGain); noise.start();

  loopNode = lowpass; // keep reference
}

function sfx(freq=440, dur=0.08){
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type="square"; o.frequency.value=freq;
  g.gain.setValueAtTime(0.15, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime+dur);
  o.connect(g).connect(masterGain); o.start(); o.stop(audioCtx.currentTime+dur+0.02);
}

// Utilities
function randCell(){
  return { x: Math.floor(Math.random()*COLS), y: Math.floor(Math.random()*ROWS) };
}
function cellsEqual(a,b){ return a.x===b.x && a.y===b.y; }
function inSnake(c){ return snake.some(s=>cellsEqual(s,c)); }
function inObstacles(c){ return obstacles.some(o=>cellsEqual(o,c)); }
function inPowerUps(c){ return powerUps.some(p=>cellsEqual(p.pos,c)); }

function placeFood(){
  let c; do { c = randCell(); } while(inSnake(c)||inObstacles(c)||inPowerUps(c));
  food = c;
}

function placeObstacles(n=20){
  obstacles = [];
  for (let i=0;i<n;i++){
    let c; do { c = randCell(); } while(inSnake(c)||cellsEqual(c,food)||inPowerUps(c) || (c.x<5 && c.y<5));
    obstacles.push(c);
  }
}

function placePowerUp(){
  const types = Object.values(PWR_TYPES);
  const type = types[Math.floor(Math.random()*types.length)];
  let c; do { c = randCell(); } while(inSnake(c)||inObstacles(c)||cellsEqual(c,food));
  powerUps.push({ type, pos:c, ttl: 1200 }); // ~20s @60fps
}

function reset(){
  snake = [{x:5,y:5},{x:4,y:5},{x:3,y:5}];
  dir = {x:1,y:0}; nextDir = {...dir};
  powerUps = [];
  score = 0;
  effects = { mult: 1, ghost: false };
  tickMs = baseSpeed();
  placeFood();
  placeObstacles(24);
  running = false;
  lastFrame = performance.now();
  draw();
}

function start(){ running = true; lastFrame = performance.now(); frame(); }
function pause(){ running = false; }

// Input
window.addEventListener("keydown", (e)=>{
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d","W","A","S","D"].includes(e.key)){
    e.preventDefault();
    const k = e.key.toLowerCase();
    if ((k==="arrowup"||k==="w") && dir.y!==1) nextDir={x:0,y:-1};
    if ((k==="arrowdown"||k==="s") && dir.y!==-1) nextDir={x:0,y:1};
    if ((k==="arrowleft"||k==="a") && dir.x!==1) nextDir={x:-1,y:0};
    if ((k==="arrowright"||k==="d") && dir.x!==-1) nextDir={x:1,y:0};
  }
  if (e.key===" "){ running?pause():start(); initAudio(); }
});

// Touch controls (swipe)
canvas.addEventListener("touchstart",(e)=>{ touchStart = e.touches[0]; }, {passive:true});
canvas.addEventListener("touchend",(e)=>{
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.clientX;
  const dy = e.changedTouches[0].clientY - touchStart.clientY;
  const absx = Math.abs(dx), absy = Math.abs(dy);
  if (absx>absy){
    if (dx>0 && dir.x!==-1) nextDir={x:1,y:0};
    if (dx<0 && dir.x!==1) nextDir={x:-1,y:0};
  } else {
    if (dy>0 && dir.y!==-1) nextDir={x:0,y:1};
    if (dy<0 && dir.y!==1) nextDir={x:0,y:-1};
  }
  touchStart = null;
}, {passive:true});

// Buttons
document.getElementById("playPause").onclick = ()=>{ running?pause():start(); initAudio(); };
document.getElementById("reset").onclick = ()=>{ reset(); };
// PWA install
let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e)=>{
  e.preventDefault(); deferredPrompt = e; 
  const btn = document.getElementById("install");
  btn.hidden = false;
  btn.onclick = async ()=>{ deferredPrompt.prompt(); deferredPrompt = null; btn.hidden = true; };
});

// Game loop
let acc = 0;
function frame(now = performance.now()){
  if (!running) return;
  const dt = now - lastFrame; lastFrame = now; acc += dt;
  const step = tickMs;
  while(acc >= step){
    update();
    acc -= step;
  }
  draw();
  requestAnimationFrame(frame);
}

function update(){
  dir = nextDir;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  // Wrap or collide depending on ghost
  if (effects.ghost){
    if (head.x<0) head.x = COLS-1;
    if (head.x>=COLS) head.x = 0;
    if (head.y<0) head.y = ROWS-1;
    if (head.y>=ROWS) head.y = 0;
  } else {
    if (head.x<0 || head.x>=COLS || head.y<0 || head.y>=ROWS){ gameOver(); return; }
  }

  // Self hit or obstacles
  if (!effects.ghost && (inSnake(head) || inObstacles(head))){ gameOver(); return; }

  snake.unshift(head);

  // Food
  if (cellsEqual(head, food)){
    sfx(660, 0.1);
    score += 1 * effects.mult;
    placeFood();
    // Occasionally add power-up spawn
    if (Math.random() < 0.35) placePowerUp();
    // Occasionally add a new obstacle
    if (Math.random() < 0.25) { let c; do { c = randCell(); } while(inSnake(c)||cellsEqual(c,food)||inObstacles(c));
      obstacles.push(c);
    }
    tickMs = baseSpeed();
  } else {
    snake.pop();
  }

  // Power-up pickup
  const idx = powerUps.findIndex(p=>cellsEqual(p.pos, head));
  if (idx>=0){
    const p = powerUps[idx];
    powerUps.splice(idx,1);
    triggerEffect(p.type);
  }

  // Power-up TTL decay
  powerUps.forEach(p=>p.ttl--);
  powerUps = powerUps.filter(p=>p.ttl > 0);
}

function triggerEffect(type){
  const info = PWR_INFO[type];
  if (!info) return;
  sfx(880, 0.12);
  // Clean up any existing same-type effect
  clearTimeout(effects[type+"_t"]);
  if (info.cleanup) info.cleanup();
  // Apply then schedule cleanup
  if (info.apply) info.apply();
  effects[type+"_t"] = setTimeout(()=>{
    if (info.cleanup) info.cleanup();
  }, info.dur);
}

function gameOver(){
  sfx(180, 0.2);
  running = false;
}

function draw(){
  // background checker
  ctx.fillStyle = COLORS.bgA; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
  for (let x=0; x<=W; x+=GRID){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for (let y=0; y<=H; y+=GRID){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

  // obstacles
  obstacles.forEach(o=>{
    rectCell(o, COLORS.obstacle);
    // tiny studs
    tiny(o, "#00000055"); 
  });

  // food
  rectCell(food, COLORS.food);

  // power-ups
  powerUps.forEach(p=>{
    rectCell(p.pos, PWR_INFO[p.type].color);
    ctx.save();
    ctx.globalAlpha = 0.4 + 0.3*Math.sin(performance.now()/400);
    strokeCell(p.pos, "#ffffffaa");
    ctx.restore();
  });

  // snake
  snake.forEach((s,i)=>{
    rectCell(s, i===0?COLORS.snakeHead:COLORS.snake);
  });

  // HUD
  ctx.fillStyle = COLORS.text; ctx.font = "20px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial";
  ctx.fillText(`Score: ${score}`, 14, 24);
  const flags = [];
  if (effects.mult>1) flags.push("x2");
  if (effects.ghost) flags.push("GHOST");
  const spd = Math.round(1000/Math.max(tickMs,1));
  ctx.fillText(`Speed: ${spd}`, 14, 48);
  if (flags.length) ctx.fillText(flags.join(" • "), 14, 72);

  if (!running){
    ctx.fillStyle = "#000000aa"; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 36px system-ui, -apple-system, Segoe UI";
    ctx.textAlign="center"; ctx.fillText("Paused / Ready", W/2, H/2 - 20);
    ctx.font = "18px system-ui"; ctx.fillText("Press Space or Play to Start · Eat green squares · Avoid orange blocks", W/2, H/2 + 16);
  }
}

function rectCell(c, color){
  ctx.fillStyle = color;
  ctx.fillRect(c.x*GRID+2, c.y*GRID+2, GRID-4, GRID-4);
  ctx.fillStyle = "#00000022";
  ctx.fillRect(c.x*GRID+2, c.y*GRID+2, GRID-4, 5);
}

function strokeCell(c, color){
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.strokeRect(c.x*GRID+3, c.y*GRID+3, GRID-6, GRID-6);
}

function tiny(c, color){
  ctx.fillStyle = color;
  ctx.fillRect(c.x*GRID+GRID/2-2, c.y*GRID+GRID/2-2, 4, 4);
}

// Kick off
reset();
draw();

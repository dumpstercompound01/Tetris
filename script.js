(() => {
 const canvas = document.getElementById('game');
 const ctx = canvas.getContext('2d');
 const COLS = 10, ROWS = 20, SIZE = 28;
 const PF_W = COLS * SIZE, PF_H = ROWS * SIZE;
 const PF_X = (canvas.width - PF_W) / 2;  
 const PF_Y = 30;                         
 const COLORS = {
  I: '#25f4ee',
  O: '#ffd166', 
  T: '#c77dff',
  S: '#2af598',
  Z: '#ff6a88',
  J: '#4cc9f0', 
  L: '#ff9e00',
  GHOST: 'rgba(255,255,255,0.15)'
      };
  const SHAPES = {
    I: [[1,1,1,1]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1]],
    S: [[0,1,1],[1,1,0]],
    Z: [[1,1,0],[0,1,1]],
    J: [[1,0,0],[1,1,1]],
    L: [[0,0,1],[1,1,1]],

  };
   const TYPES = Object.keys(SHAPES);
   let bag = [];
   function nextFromBag(){
     if (bag.length === 0) bag = shuffle([...TYPES]);
     return bag.pop();
  }
  function shuffle(a){
    for(let i=a.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
 const board = Array.from({length: ROWS}, () => Array(COLS).fill(null));
 let current = null;
 let hold = null, canHold = true;
 let nextType = nextFromBag();
 let dropInterval = 800;    
 let lastTime = 0, acc = 0;
 let score = 0, lines = 0, level = 1;
 let gameOver = false;
const LOCK_DELAY = 500; 
 let lockTimer = 0;
 const particles = [];
  function spawnParticle() {
    if (particles.length > 120) return;
    const x = PF_X + Math.random()*PF_W;
    const y = PF_Y - 10 - Math.random()*60;
    const size = 1 + Math.random()*2;
    const speed = 0.3 + Math.random()*0.7;
    const hue = Math.floor(Math.random()*360);
    particles.push({x,y,size,speed,hue,life: 120 + Math.random()*160});
  }
  function updateParticles() {
    if (Math.random() < 0.4) spawnParticle();
    for (const p of particles) {
      p.y += p.speed;
      p.x += Math.sin((p.y + p.hue) * 0.01) * 0.2;
      p.life -= 1;
    }
    for (let i=particles.length-1;i>=0;i--) {
      if (particles[i].y > PF_Y + PF_H + 10 || particles[i].life <= 0) particles.splice(i,1);
    }
  }

  function drawParticles() {
    for (const p of particles) {
     ctx.fillStyle = `hsla(${p.hue},100%,70%,0.9)`;
      ctx.shadowColor = `hsl(${p.hue},100%,60%)`;
     ctx.shadowBlur = 8;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.shadowBlur = 0;
  }

  function cloneMatrix(m){ return m.map(r => r.slice()); }
  function rotateCW(m){
    const R = m.length, C = m[0].length, out = Array.from({length:C}, ()=>Array(R).fill(0));
   for (let r=0;r<R;r++) for (let c=0;c<C;c++) out[c][R-1-r] = m[r][c];
    return out;
  }

  function newPiece(type) {
    const shape = cloneMatrix(SHAPES[type]);
    const color = COLORS[type];
    const x = ((COLS - shape[0].length) / 2) | 0; 
    const y = -shape.length; 
    return {type, shape, color, x, y};
  }

  function spawn() {
    const type = nextType;
   nextType = nextFromBag(); 
  current = newPiece(type);
    canHold = true;
    lockTimer = 0;
    if (collides(current, current.x, current.y)) {
      gameOver = true;
    }
  }

  function collides(piece, nx, ny, nshape = piece.shape) {
    for (let r=0;r<nshape.length;r++){
      for (let c=0;c<nshape[0].length;c++){
        if (!nshape[r][c]) continue;
      const x = nx + c, y = ny + r;
        if (x < 0 || x >= COLS) return true; 
        if (y >= ROWS) return true; 
        if (y >= 0 && board[y][x]) return true; 
      }
    }
    return false;
  }

  function merge(piece){
    for (let r=0;r<piece.shape.length;r++){
      for (let c=0;c<piece.shape[0].length;c++){
        if (!piece.shape[r][c]) continue;
        const x = piece.x + c, y = piece.y + r;
        if (y >= 0 && y < ROWS) board[y][x] = piece.color;
      }
    }
  }

  function clearLines(){
    let cleared = 0;
    outer: for (let y=ROWS-1; y>=0; y--){
      for (let x=0; x<COLS; x++){
        if (!board[y][x]) { continue outer; } 
      }
     board.splice(y,1);
     board.unshift(Array(COLS).fill(null)); 
    cleared++;
      y++;
    }
    if (cleared){
      score += [0, 100, 300, 500, 800][cleared] * level; 
      lines += cleared;
      level = 1 + Math.floor(lines / 10);
      dropInterval = Math.max(120, 800 - (level-1)*60); 
    }
  }
  function softDrop(){
    if (gameOver || !current) return;
    if (!collides(current, current.x, current.y+1)){
      current.y++; lockTimer = 0; 
    } else {
      if (lockTimer === 0) lockTimer = performance.now(); 
      else if (performance.now() - lockTimer > LOCK_DELAY){
        merge(current); clearLines(); spawn();
      }
    }
  }

  function hardDrop(){
    if (gameOver || !current) return;
    let initialY = current.y;
    while (!collides(current, current.x, current.y+1)) current.y++;
    score += (current.y - initialY) * 2;
    merge(current);
    clearLines();
    spawn();
  }

  function move(dx){
    if (gameOver || !current) return;
    if (!collides(current, current.x+dx, current.y)) { current.x += dx; lockTimer = 0; } 
  }

  function tryRotateCW(){
    if (gameOver || !current) return;
    const rotated = rotateCW(current.shape);
    const kicksJLTSZ = [ [0,0], [-1,0], [-1,1], [0,-2], [-1,-2] ];
    const kicksI = [ [0,0], [-2,0], [1,0], [-2,-1], [1,2] ];
    const activeKicks = (current.type === 'I') ? kicksI : kicksJLTSZ;
 for (const [kx,ky] of activeKicks){
      if (!collides(current, current.x+kx, current.y+ky, rotated)){
        current.x += kx; current.y += ky; current.shape = rotated; lockTimer = 0; return;
      }
    }
  }
  function holdSwap(){
    if (!canHold || gameOver || !current) return;
    if (!hold){
      hold = current.type;
      current = null;
      spawn();
    } else {
      const tmp = hold;
      hold = current.type;
      current = newPiece(tmp);
      if (collides(current, current.x, current.y)){
       
        if (!collides(current, current.x, current.y-1)) {
            current.y -= 1;
        } else {
            gameOver = true;
        }
      }
      canHold = false; 
    }
    lockTimer = 0; 
  }
  function ghostY(piece){
    let y = piece.y;
    while (!collides(piece, piece.x, y+1)) y++;
    return y;
  }
  function drawCell(gx, gy, color, glow=14, alpha=1){
    const x = PF_X + gx*SIZE, y = PF_Y + gy*SIZE;
   ctx.globalAlpha = alpha;
   ctx.fillStyle = color;
   ctx.shadowColor = color;
   ctx.shadowBlur = glow;
   ctx.fillRect(x+1, y+1, SIZE-2, SIZE-2);
   ctx.shadowBlur = 0;
   ctx.globalAlpha = 1;
  }

  function drawBoard(){
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let r=0;r<=ROWS;r++){
     const y = PF_Y + r*SIZE + .5;
      ctx.beginPath(); ctx.moveTo(PF_X+.5, y); ctx.lineTo(PF_X+PF_W-.5, y); ctx.stroke();
    }
    for (let c=0;c<=COLS;c++){
      const x = PF_X + c*SIZE + .5;
      ctx.beginPath(); ctx.moveTo(x, PF_Y+.5); ctx.lineTo(x, PF_Y+PF_H-.5); ctx.stroke();
    }
    ctx.restore();
    for (let y=0;y<ROWS;y++){
      for (let x=0;x<COLS;x++){
        const cell = board[y][x];
    if (cell) drawCell(x,y,cell,16);
      }
    }
  }

  function drawPiece(piece){
    for (let r=0;r<piece.shape.length;r++){
      for (let c=0;c<piece.shape[0].length;c++){
    if (!piece.shape[r][c]) continue;
        const gx = piece.x + c, gy = piece.y + r;
        if (gy >= 0) drawCell(gx, gy, piece.color, 18);
      }
    }
  }

  function drawGhost(piece){
    const y = ghostY(piece);
   for (let r=0;r<piece.shape.length;r++){
    for (let c=0;c<piece.shape[0].length;c++){
      if (!piece.shape[r][c]) continue;
  const gx = piece.x + c, gy = y + r;
        if (gy >= 0) drawCell(gx, gy, COLORS.GHOST, 6, 0.6);
      }
    }
  }

  function drawUI(){
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 20px system-ui, Arial';
    ctx.fillText('NEON TETRIS', PF_X + PF_W/2 - 70, PF_Y - 10);
    const sx = PF_X + PF_W + 16, sy = PF_Y + 4;
    ctx.font = '13px system-ui, Arial';
    ctx.fillStyle = 'rgba(215,234,255,0.9)';
    ctx.fillText(`Score: ${score}` , sx, sy+0);
    ctx.fillText(`Lines: ${lines}` , sx, sy+20);
    ctx.fillText(`Level: ${level}` , sx, sy+40);
    ctx.fillText('Next:', sx, sy+72);
    const preview = SHAPES[nextType];
    const px = sx, py = sy + 86;
    ctx.save();
    ctx.translate(px, py);
    const ncolor = COLORS[nextType];
    for (let r=0;r<preview.length;r++){
      for (let c=0;c<preview[0].length;c++){
        if (!preview[r][c]) continue;
        ctx.shadowColor = ncolor; ctx.shadowBlur = 10;
        ctx.fillStyle = ncolor;
        ctx.fillRect(c*(SIZE-6), r*(SIZE-6), SIZE-8, SIZE-8);
      }
    }
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.fillText('Hold:', sx, sy+160);
    if (hold){
      const hPreview = SHAPES[hold];
      ctx.save(); ctx.translate(sx, sy+174);
      const hcolor = COLORS[hold];
      for (let r=0;r<hPreview.length;r++){
        for (let c=0;c<hPreview[0].length;c++){
          if (!hPreview[r][c]) continue;
          ctx.shadowColor = hcolor; ctx.shadowBlur = 10;
          ctx.fillStyle = hcolor;
          ctx.fillRect(c*(SIZE-6), r*(SIZE-6), SIZE-8, SIZE-8);
        }
      }
      ctx.restore();
    }
  }
  function update(time=0){
    const dt = time - lastTime; lastTime = time;
    acc += dt;

    updateParticles();
    if (!gameOver){
      if (acc > dropInterval){ acc = 0; softDrop(); }
    }
    ctx.clearRect(0,0,canvas.width, canvas.height);
    drawParticles();
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,22,0.65)';
    ctx.shadowColor = 'rgba(0,255,255,0.2)'; ctx.shadowBlur = 20;
    ctx.fillRect(PF_X-10, PF_Y-10, PF_W+20, PF_H+20);
    ctx.restore();

    drawBoard();
    if (current){
      drawGhost(current);
      drawPiece(current);
    }
    drawUI();
    if (gameOver){
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(PF_X, PF_Y + PF_H/2 - 50, PF_W, 110);
      ctx.shadowColor = '#fff'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#e6f3ff';
      ctx.font = '700 24px system-ui, Arial';
      ctx.fillText('GAME OVER', PF_X + 45, PF_Y + PF_H/2 - 10);
      ctx.font = '15px system-ui, Arial';
      ctx.fillText('Press R to Restart', PF_X + 68, PF_Y + PF_H/2 + 22);
      ctx.shadowBlur = 0;
    }
    requestAnimationFrame(update);
  }
  
  document.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR' || e.key.toLowerCase() === 'r') {
    e.preventDefault();
      reset();
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
        e.preventDefault();
    }
    switch(e.code){
    case 'ArrowLeft': move(-1); break;
    case 'ArrowRight': move(1); break;
    case 'ArrowDown': softDrop(); break;
    case 'ArrowUp': tryRotateCW(); break;
    case 'Space': hardDrop(); break;
    case 'KeyC': holdSwap(); break;
    }
  });

function reset(){
   for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) board[r][c] = null;
   score = 0; lines = 0; level = 1; dropInterval = 800;
    gameOver = false;
    lastTime = performance.now(); 
    acc = 0; hold = null; canHold = true;
    bag = []; nextType = nextFromBag();
    spawn();
  }
  reset();
  requestAnimationFrame(update);
})();
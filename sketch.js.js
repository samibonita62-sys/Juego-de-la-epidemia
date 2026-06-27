// ============================================================
//  EPIDEMIC NETWORK — Simulación de epidemia con red de nodos
// ============================================================

// --- Parámetros globales ---
const NUM_NODES       = 40;
const CONN_RADIUS     = 110;
const INFECT_RADIUS   = 30;
const EXPOSE_CHANCE   = 0.006; // un poco más rápido que antes (era 0.003)
const INFECT_CHANCE   = 0.004; // un poco más rápido que antes (era 0.002)
const RECOVER_TIME    = 1500;  // ligeramente reducido (era 1800)
const HOSPITAL_CAP    = 6;
const MUTATION_CHANCE = 0.0015;

// --- Estado del juego ---
let nodes       = [];
let connections = [];
let recursos    = { vacunas: 12, cuarentenas: 5, rastreo: 3, cortes: 10 };
let hospitalOcupado = 0;
let gameState   = 'intro';     // 'intro' | 'playing' | 'win' | 'lose'
let dia         = 0;
let frameCount2 = 0;
let selectedTool = 'corte';
let mutaciones  = 0;
let stats       = { sanos:0, expuestos:0, infectados:0, recuperados:0, muertos:0 };
let hoverConn   = -1;

// Botón empezar
const BTN = { x: 250, y: 340, w: 200, h: 48 };

// --- Paleta de colores ---
const COL = {
  healthy:     [80,  200, 100],
  exposed:     [255, 200,  50],
  infected:    [220,  50,  50],
  infected_mut:[255, 100, 200],
  recovered:   [100, 160, 255],
  dead:        [ 80,  80,  80],
  vaccinated:  [ 60, 100, 220],
  quarantine:  [180, 120, 255],
};

// ============================================================
function setup() {
  createCanvas(700, 520);
  textFont('monospace');
  // La red se genera al pulsar Empezar, aquí solo mostramos intro
}

// ============================================================
function generarRed() {
  nodes = [];
  connections = [];
  hospitalOcupado = 0;
  dia = 0; frameCount2 = 0;
  mutaciones = 0;
  gameState = 'playing';
  selectedTool = 'corte';
  recursos = { vacunas: 12, cuarentenas: 5, rastreo: 3, cortes: 10 };

  for (let i = 0; i < NUM_NODES; i++) {
    nodes.push(new Node(random(30, 490), random(30, 490)));
  }
  nodes[0].infectar(false);

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (dist(nodes[i].x, nodes[i].y, nodes[j].x, nodes[j].y) < CONN_RADIUS) {
        connections.push([i, j]);
        nodes[i].vecinos.push(j);
        nodes[j].vecinos.push(i);
      }
    }
  }
}

// ============================================================
function draw() {
  if (gameState === 'intro') {
    dibujarIntro();
    return;
  }
  if (gameState !== 'playing') {
    dibujarPantallFinal();
    return;
  }

  background(15, 20, 35);
  frameCount2++;
  if (frameCount2 % 60 === 0) dia++;

  // Actualizar todos los nodos
  for (let n of nodes) n.actualizar();

  // Contagio por red de conexiones (más realista)
  for (let [i, j] of connections) {
    let a = nodes[i], b = nodes[j];
    if (a.status === 'infected' || a.status === 'infected_mut') {
      if (b.status === 'healthy' && random(1) < INFECT_CHANCE * (a.status === 'infected_mut' ? 2 : 1)) {
        b.exponer();
      }
    }
    if (b.status === 'infected' || b.status === 'infected_mut') {
      if (a.status === 'healthy' && random(1) < INFECT_CHANCE * (b.status === 'infected_mut' ? 2 : 1)) {
        a.exponer();
      }
    }
  }

  calcularStats();
  checkGameOver();

  // Detectar línea bajo el cursor (solo con herramienta corte)
  hoverConn = -1;
  if (selectedTool === 'corte') {
    let mejorDist = 8;
    for (let k = 0; k < connections.length; k++) {
      let [i, j] = connections[k];
      let d = distPuntoSegmento(mouseX, mouseY, nodes[i].x, nodes[i].y, nodes[j].x, nodes[j].y);
      if (d < mejorDist) { mejorDist = d; hoverConn = k; }
    }
  }

  // --- Dibujar conexiones ---
  dibujarConexiones();

  // --- Dibujar nodos ---
  for (let n of nodes) n.dibujar();

  // --- Panel lateral ---
  dibujarPanel();
}

// ============================================================
function dibujarIntro() {
  background(15, 20, 35);

  // Partículas de fondo decorativas (simula red)
  stroke(40, 70, 120, 60);
  strokeWeight(0.8);
  for (let i = 0; i < 18; i++) {
    let x1 = 60 + i * 35, y1 = 80 + sin(frameCount * 0.01 + i) * 15;
    let x2 = 80 + i * 33, y2 = 160 + cos(frameCount * 0.012 + i) * 12;
    line(x1, y1, x2, y2);
  }

  // Título principal
  textAlign(CENTER);
  noStroke();

  // Sombra del título
  fill(220, 50, 50, 80);
  textSize(46);
  text('EPIDEMIC NETWORK', width / 2 + 3, 78);

  // Título
  fill(220, 50, 50);
  textSize(46);
  text('EPIDEMIC NETWORK', width / 2, 75);

  // Subtítulo
  fill(180, 200, 255);
  textSize(13);
  text('Simulador de Crisis Sanitaria', width / 2, 102);

  // Línea separadora
  stroke(60, 80, 130);
  strokeWeight(1);
  line(120, 115, width - 120, 115);
  noStroke();

  // --- Ficha del virus ---
  let cx = width / 2;
  let fy = 138;

  fill(255, 100, 100);
  textSize(14);
  text('⚠  ALERTA SANITARIA GLOBAL — PATÓGENO NX-7 "NEXUS"', cx, fy);

  fill(160, 180, 220);
  textSize(11);
  text('Año 2031. Un virus ARN de transmisión respiratoria se ha detectado', cx, fy + 22);
  text('en una comunidad densamente conectada. Modelado sobre el SARS-CoV-2,', cx, fy + 38);
  text('el H1N1 y el sarampión, el NX-7 viaja por redes de contacto social.', cx, fy + 54);

  // Datos del virus en dos columnas
  let col1x = 170, col2x = 450, dy = 85;
  textAlign(LEFT);

  const datos = [
    ['Transmisión:',   'Contacto directo y aerosoles'],
    ['R0 estimado:',   '~2.8  (sin intervención)'],
    ['Incubación:',    '4 – 12 días'],
    ['Mortalidad:',    '10% hosp. · 30% sin cama · 50% mutante'],
    ['Mutación:',      'Variante NX-7Δ — doble contagio'],
    ['Inmunidad:',     'Permanente tras recuperación'],
  ];

  for (let i = 0; i < datos.length; i++) {
    let x = i % 2 === 0 ? col1x : col2x;
    let y = fy + dy + floor(i / 2) * 26;
    fill(255, 180, 80);
    textSize(10);
    text(datos[i][0], x, y);
    fill(190, 210, 255);
    text(datos[i][1], x + 90, y);
  }

  // Línea separadora
  textAlign(CENTER);
  stroke(60, 80, 130);
  strokeWeight(1);
  line(120, fy + dy + 82, width - 120, fy + dy + 82);
  noStroke();

  // Mini instrucciones
  fill(140, 170, 220);
  textSize(10);
  text('Corta conexiones  ✂  ·  Vacuna personas  ·  Aplica cuarentenas  ·  Rastrea contactos', cx, fy + dy + 100);
  text('Salva al menos el 60 % de la población para ganar', cx, fy + dy + 116);

  // --- Botón EMPEZAR ---
  let bx = BTN.x, by = BTN.y, bw = BTN.w, bh = BTN.h;
  let hover = mouseX > bx && mouseX < bx + bw && mouseY > by && mouseY < by + bh;

  // Brillo exterior al hacer hover
  if (hover) {
    noFill();
    stroke(220, 80, 80, 80);
    strokeWeight(8);
    rect(bx - 4, by - 4, bw + 8, bh + 8, 14);
  }

  // Fondo del botón
  noStroke();
  fill(hover ? color(200, 40, 40) : color(160, 30, 30));
  rect(bx, by, bw, bh, 10);

  // Texto del botón
  fill(255, 230, 230);
  textSize(18);
  textAlign(CENTER);
  text('▶  EMPEZAR', bx + bw / 2, by + bh / 2 + 6);

  // Tecla alternativa
  fill(100, 120, 160);
  textSize(9);
  text('o presiona  [ENTER]', cx, BTN.y + BTN.h + 20);

  textAlign(LEFT);
}

// ============================================================
function dibujarConexiones() {
  for (let k = 0; k < connections.length; k++) {
    let [i, j] = connections[k];
    let a = nodes[i], b = nodes[j];
    let esActiva  = (a.status.startsWith('inf') || b.status.startsWith('inf'));
    let esExpuesta = (a.status === 'exposed' || b.status === 'exposed');
    let esHover   = (k === hoverConn);

    if (esHover && selectedTool === 'corte') {
      // Resaltar línea bajo el cursor con tijera
      stroke(255, 80, 80, 230);
      strokeWeight(3);
      drawingContext.setLineDash([6, 5]);
    } else if (esActiva) {
      let pulso = 0.4 + 0.6 * abs(sin(frameCount2 * 0.05 + i));
      stroke(220, 50, 50, 180 * pulso);
      strokeWeight(1.8);
      drawingContext.setLineDash([]);
    } else if (esExpuesta) {
      stroke(255, 200, 50, 120);
      strokeWeight(1.2);
      drawingContext.setLineDash([]);
    } else {
      stroke(80, 120, 160, 60);
      strokeWeight(0.8);
      drawingContext.setLineDash([]);
    }
    line(a.x, a.y, b.x, b.y);
    drawingContext.setLineDash([]);
  }

  // Cursor tijera cuando la herramienta corte está activa
  if (selectedTool === 'corte' && mouseX < 500) {
    fill(255, 220, 80);
    noStroke();
    textSize(16);
    textAlign(LEFT);
    text('✂', mouseX + 8, mouseY - 4);
  }
}

// ============================================================
function dibujarPanel() {
  // Fondo panel derecho
  fill(20, 28, 45);
  noStroke();
  rect(500, 0, 200, height);

  // Título
  fill(200, 220, 255);
  textSize(15);
  textAlign(LEFT);
  text('EPIDEMIC SIM', 510, 30);

  fill(120, 140, 180);
  textSize(11);
  text(`Día: ${dia}`, 510, 52);
  text(`Mutaciones: ${mutaciones}`, 510, 68);
  text(`Hospital: ${hospitalOcupado}/${HOSPITAL_CAP}`, 510, 84);

  // Estadísticas con barras
  let total = nodes.length;
  let barX = 510, barW = 175, barH = 12;
  let barY = 105;
  textSize(10);

  const statDefs = [
    { key:'sanos',      label:'Sanos',       col:[80,200,100] },
    { key:'expuestos',  label:'Expuestos',   col:[255,200,50] },
    { key:'infectados', label:'Infectados',  col:[220,50,50] },
    { key:'recuperados',label:'Recuperados', col:[100,160,255] },
    { key:'muertos',    label:'Muertos',     col:[80,80,80] },
  ];

  for (let s of statDefs) {
    let pct = stats[s.key] / total;
    fill(40, 50, 70);
    rect(barX, barY, barW, barH, 3);
    fill(...s.col);
    rect(barX, barY, barW * pct, barH, 3);
    fill(200, 220, 255);
    text(`${s.label}: ${stats[s.key]}`, barX, barY + barH + 11);
    barY += 28;
  }

  // Herramientas
  barY += 10;
  fill(200, 220, 255);
  textSize(12);
  text('HERRAMIENTAS:', 510, barY);
  barY += 18;

  const tools = [
    { id:'corte',      label:`✂ Cortar [X] x${recursos.cortes}`,   col:[255,220,80] },
    { id:'vacuna',     label:`Vacuna [V] x${recursos.vacunas}`,     col:[60,100,220] },
    { id:'cuarentena', label:`Cuarentena [C] x${recursos.cuarentenas}`, col:[180,120,255] },
    { id:'rastreo',    label:`Rastreo [R] x${recursos.rastreo}`,    col:[255,180,80] },
  ];

  for (let t of tools) {
    let activa = selectedTool === t.id;
    fill(activa ? [...t.col, 255] : [40, 50, 70]);
    stroke(activa ? [255,255,255] : [60,80,110]);
    strokeWeight(activa ? 2 : 1);
    rect(510, barY - 13, 175, 20, 4);
    fill(activa ? [255,255,255] : [...t.col]);
    noStroke();
    textSize(10);
    text(t.label, 516, barY + 1);
    barY += 26;
  }

  fill(100, 120, 160);
  textSize(9);
  text('Click nodo: usar herramienta', 510, barY);
  text('Click línea: cortar conexión', 510, barY + 12);
  text('X/V/C/R: cambiar herramienta', 510, barY + 24);
  text('[N]: nueva partida', 510, barY + 36);
}

// ============================================================
function dibujarPantallFinal() {
  background(15, 20, 35);
  // Dibujar red de fondo estática
  for (let [i,j] of connections) {
    stroke(40, 50, 80, 80);
    strokeWeight(0.8);
    line(nodes[i].x, nodes[i].y, nodes[j].x, nodes[j].y);
  }
  for (let n of nodes) n.dibujar();

  // Overlay
  fill(0, 0, 0, 160);
  noStroke();
  rect(0, 0, width, height);

  textAlign(CENTER);
  if (gameState === 'win') {
    fill(80, 220, 120);
    textSize(42);
    text('EPIDEMIA CONTENIDA', width/2, height/2 - 40);
    fill(180, 255, 200);
    textSize(18);
    text(`Sobrevivieron ${stats.sanos + stats.recuperados} personas`, width/2, height/2 + 10);
    text(`Días de epidemia: ${dia}`, width/2, height/2 + 35);
  } else {
    fill(220, 60, 60);
    textSize(42);
    text('COLAPSO SANITARIO', width/2, height/2 - 40);
    fill(255, 180, 180);
    textSize(18);
    text(`${stats.muertos} personas fallecieron`, width/2, height/2 + 10);
    text(`Mutaciones registradas: ${mutaciones}`, width/2, height/2 + 35);
  }
  fill(150, 180, 255);
  textSize(14);
  text('Presiona [N] para volver al menú', width/2, height/2 + 80);
  textAlign(LEFT);
}

// ============================================================
function calcularStats() {
  stats = { sanos:0, expuestos:0, infectados:0, recuperados:0, muertos:0 };
  for (let n of nodes) {
    if      (n.status === 'healthy')      stats.sanos++;
    else if (n.status === 'exposed')      stats.expuestos++;
    else if (n.status.startsWith('inf'))  stats.infectados++;
    else if (n.status === 'recovered')    stats.recuperados++;
    else if (n.status === 'dead')         stats.muertos++;
    else if (n.status === 'vaccinated')   stats.sanos++;   // vacunados cuentan como sanos
    else if (n.status === 'quarantine')   stats.infectados++;
  }
}

// ============================================================
function checkGameOver() {
  let infActivos = nodes.filter(n => n.status.startsWith('inf') || n.status === 'exposed').length;
  if (infActivos === 0 && dia > 0) {
    gameState = stats.muertos > NUM_NODES * 0.4 ? 'lose' : 'win';
  }
  if (stats.muertos > NUM_NODES * 0.5) gameState = 'lose';
}

// ============================================================
function mousePressed() {
  // Pantalla intro: solo detectar botón empezar
  if (gameState === 'intro') {
    let bx = BTN.x, by = BTN.y, bw = BTN.w, bh = BTN.h;
    if (mouseX > bx && mouseX < bx + bw && mouseY > by && mouseY < by + bh) {
      generarRed();
    }
    return;
  }

  if (gameState !== 'playing') return;
  if (mouseX > 500) return;

  // Herramienta corte: click sobre una línea
  if (selectedTool === 'corte') {
    if (hoverConn !== -1 && recursos.cortes > 0) {
      cortarConexion(hoverConn);
      recursos.cortes--;
    }
    return;
  }

  // Otras herramientas: click sobre un nodo
  for (let n of nodes) {
    if (dist(mouseX, mouseY, n.x, n.y) < 16) {
      usarHerramienta(n);
      break;
    }
  }
}

// Elimina una conexión y actualiza la lista de vecinos de ambos nodos
function cortarConexion(k) {
  let [i, j] = connections[k];
  // Quitar de la lista de vecinos de cada nodo
  nodes[i].vecinos = nodes[i].vecinos.filter(v => v !== j);
  nodes[j].vecinos = nodes[j].vecinos.filter(v => v !== i);
  // Eliminar la conexión del array
  connections.splice(k, 1);
  // Ajustar hoverConn para que no quede apuntando a un índice viejo
  hoverConn = -1;
}

function usarHerramienta(n) {
  if (selectedTool === 'vacuna' && recursos.vacunas > 0) {
    if (n.status === 'healthy') {
      n.status = 'vaccinated';
      recursos.vacunas--;
    }
  } else if (selectedTool === 'cuarentena' && recursos.cuarentenas > 0) {
    if (n.status.startsWith('inf') || n.status === 'exposed') {
      n.status = 'quarantine';
      n.vx = 0; n.vy = 0;        // aislado, no se mueve
      recursos.cuarentenas--;
    }
  } else if (selectedTool === 'rastreo' && recursos.rastreo > 0) {
    // Rastreo: vacuna a todos los vecinos del nodo
    if (recursos.vacunas >= n.vecinos.length) {
      for (let vi of n.vecinos) {
        if (nodes[vi].status === 'healthy') {
          nodes[vi].status = 'vaccinated';
          recursos.vacunas--;
        }
      }
      recursos.rastreo--;
    }
  }
}

// ============================================================
function keyPressed() {
  if (gameState === 'intro' && (key === 'Enter' || keyCode === ENTER)) {
    generarRed();
    return;
  }
  if (key === 'x' || key === 'X') selectedTool = 'corte';
  if (key === 'v' || key === 'V') selectedTool = 'vacuna';
  if (key === 'c' || key === 'C') selectedTool = 'cuarentena';
  if (key === 'r' || key === 'R') selectedTool = 'rastreo';
  if (key === 'n' || key === 'N') gameState = 'intro'; // volver a intro
}

// ============================================================
// Distancia de un punto (px,py) al segmento (ax,ay)-(bx,by)
function distPuntoSegmento(px, py, ax, ay, bx, by) {
  let dx = bx - ax, dy = by - ay;
  let lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(px, py, ax, ay);
  let t = constrain(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return dist(px, py, ax + t * dx, ay + t * dy);
}

// ============================================================
//  CLASE NODE
// ============================================================
class Node {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    this.vx = random(-0.25, 0.25);
    this.vy = random(-0.25, 0.25);
    this.status      = 'healthy';
    this.timer       = 0;    // frames desde infección
    this.esMutante   = false;
    this.vecinos     = [];   // índices de vecinos conectados
    this.enHospital  = false;
  }

  exponer() {
    if (this.status === 'healthy') {
      this.status = 'exposed';
      this.timer  = 0;
    }
  }

  infectar(mutante) {
    this.status   = mutante ? 'infected_mut' : 'infected';
    this.esMutante = mutante;
    this.timer    = 0;
    // Hospitalizar si hay cama disponible
    if (hospitalOcupado < HOSPITAL_CAP) {
      this.enHospital = true;
      hospitalOcupado++;
    }
  }

  actualizar() {
    if (this.status === 'dead' || this.status === 'quarantine') return;

    // Movimiento suave
    this.x += this.vx;
    this.y += this.vy;
    // Límites zona de juego (no entrar al panel)
    if (this.x < 10 || this.x > 490) this.vx *= -1;
    if (this.y < 10 || this.y > 510) this.vy *= -1;

    // Progresión de enfermedad
    if (this.status === 'exposed') {
      this.timer++;
      if (random(1) < EXPOSE_CHANCE) {
        let esMut = random(1) < MUTATION_CHANCE * (mutaciones + 1);
        if (esMut) mutaciones++;
        this.infectar(esMut);
      }
    }

    if (this.status === 'infected' || this.status === 'infected_mut') {
      this.timer++;
      // Contagio dinámico por proximidad (además del de red)
      for (let otro of nodes) {
        if (otro.status === 'healthy' && dist(this.x, this.y, otro.x, otro.y) < INFECT_RADIUS) {
          if (random(1) < INFECT_CHANCE * 0.2) otro.exponer();
        }
      }
      // Mutación espontánea
      if (this.status === 'infected' && random(1) < MUTATION_CHANCE) {
        this.status = 'infected_mut';
        this.esMutante = true;
        mutaciones++;
      }
      // Resolución: recuperar o morir
      if (this.timer > RECOVER_TIME) {
        let mortProb = this.enHospital ? 0.1 : (this.esMutante ? 0.5 : 0.3);
        if (this.enHospital) hospitalOcupado--;
        this.enHospital = false;
        if (random(1) < mortProb) {
          this.status = 'dead';
          this.vx = 0; this.vy = 0;
        } else {
          this.status = 'recovered';
        }
      }
    }
  }

  dibujar() {
    // Aura de peligro para infectados
    if (this.status === 'infected' || this.status === 'infected_mut') {
      let pulso = 0.3 + 0.7 * abs(sin(frameCount * 0.08 + this.x));
      let c = this.status === 'infected_mut' ? color(255, 100, 200, 60 * pulso) : color(220, 50, 50, 60 * pulso);
      noStroke();
      fill(c);
      ellipse(this.x, this.y, INFECT_RADIUS * 2);
    }

    // Cuerpo del nodo
    let col = COL[this.status] || COL.healthy;
    noStroke();
    // Sombra suave
    fill(0, 0, 0, 60);
    ellipse(this.x + 2, this.y + 2, 22);
    fill(...col);
    ellipse(this.x, this.y, 20);

    // Indicador hospital
    if (this.enHospital) {
      stroke(255, 255, 255, 200);
      strokeWeight(1.5);
      noFill();
      ellipse(this.x, this.y, 26);
      noStroke();
    }

    // Cruz de muerto
    if (this.status === 'dead') {
      stroke(150, 150, 150);
      strokeWeight(1.5);
      line(this.x - 5, this.y - 5, this.x + 5, this.y + 5);
      line(this.x + 5, this.y - 5, this.x - 5, this.y + 5);
      noStroke();
    }

    // Signo de mutante
    if (this.status === 'infected_mut') {
      fill(255, 255, 255, 200);
      textSize(8);
      textAlign(CENTER);
      text('!', this.x, this.y + 3);
      textAlign(LEFT);
    }
  }
}

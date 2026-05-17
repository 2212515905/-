const MAX_FOLDS = 3;
const FOLD_COLORS = ['#5a9fd4', '#ff6b35', '#96ceb4'];

let foldHistory = [];
let pendingFold = null;
let isDragging = false;
let dragFoldIndex = -1;
let isDrawingFold = false;
let drawStartPoint = null;

const STATE = {
  phase: '待设计',
  isFlying: false,
  currentFoldStep: 0,
  isAnimating: false,
};

const PAPER_MARGIN = 40;
const PAPER_WIDTH = 800 - PAPER_MARGIN * 2;
const PAPER_HEIGHT = 450 - PAPER_MARGIN * 2;

const canvas = document.getElementById('foldCanvas');
const ctx = canvas.getContext('2d');

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function drawPaper(creases = []) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#fafafa';
  ctx.fillRect(PAPER_MARGIN, PAPER_MARGIN, PAPER_WIDTH, PAPER_HEIGHT);

  ctx.strokeStyle = 'rgba(139, 119, 100, 0.08)';
  ctx.lineWidth = 1;
  for (let i = PAPER_MARGIN; i <= canvas.width - PAPER_MARGIN; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, PAPER_MARGIN);
    ctx.lineTo(i, canvas.height - PAPER_MARGIN);
    ctx.stroke();
  }
  for (let j = PAPER_MARGIN; j <= canvas.height - PAPER_MARGIN; j += 40) {
    ctx.beginPath();
    ctx.moveTo(PAPER_MARGIN, j);
    ctx.lineTo(canvas.width - PAPER_MARGIN, j);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(139, 119, 100, 0.15)';
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(PAPER_MARGIN + 20, PAPER_MARGIN + 20, PAPER_WIDTH - 40, PAPER_HEIGHT - 40);
  ctx.setLineDash([]);

  creases.forEach((crease, i) => {
    drawCrease(crease, i);
  });
}

function drawCrease(crease, index) {
  const color = FOLD_COLORS[index % FOLD_COLORS.length];
  
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.6;
  
  ctx.beginPath();
  ctx.moveTo(crease.x1, crease.y1);
  ctx.lineTo(crease.x2, crease.y2);
  ctx.stroke();
  
  ctx.restore();
}

function drawFoldLine(fold, index, isPending = false) {
  const color = FOLD_COLORS[foldHistory.length % FOLD_COLORS.length];

  ctx.save();

  if (isPending) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.setLineDash([15, 10]);

    ctx.beginPath();
    ctx.moveTo(fold.x1, fold.y1);
    ctx.lineTo(fold.x2, fold.y2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(fold.x1, fold.y1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fold.x2, fold.y2, 7, 0, Math.PI * 2);
    ctx.fill();

    const centerX = (fold.x1 + fold.x2) / 2;
    const centerY = (fold.y1 + fold.y2) / 2;

    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'white';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', centerX, centerY);
  } else {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(fold.x1, fold.y1);
    ctx.lineTo(fold.x2, fold.y2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(fold.x1, fold.y1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fold.x2, fold.y2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function render() {
  drawPaper(foldHistory);

  if (pendingFold) {
    drawFoldLine(pendingFold, foldHistory.length, true);
  }

  updateUI();
}

function updateUI() {
  const applyBtn = document.getElementById('applyBtn');
  const clearBtn = document.getElementById('clearBtn');
  const launchBtn = document.getElementById('launchBtn');
  const presetBtns = document.querySelectorAll('.preset-btn');

  applyBtn.disabled = foldHistory.length === 0 || STATE.isFlying || STATE.isAnimating;
  launchBtn.disabled = foldHistory.length < 2 || STATE.isFlying || STATE.phase === '待设计';
  clearBtn.disabled = foldHistory.length === 0 || STATE.isFlying;
  presetBtns.forEach(btn => btn.disabled = STATE.isFlying);

  const foldsList = document.getElementById('foldsList');
  foldsList.innerHTML = '';

  if (foldHistory.length === 0) {
    foldsList.innerHTML = '<p style="color: #968a7a; font-size: 13px; text-align: center; padding: 20px;">第 1 步：按住 Shift + 左键绘制折痕</p>';
  } else {
    foldHistory.forEach((fold, i) => {
      const foldItem = document.createElement('div');
      foldItem.className = 'fold-item';
      foldItem.innerHTML = `
        <div class="fold-info">
          <span class="fold-number" style="background: ${FOLD_COLORS[i % FOLD_COLORS.length]}">${i + 1}</span>
          <span class="fold-label">折痕 ${i + 1}</span>
        </div>
        <div class="fold-controls">
          <button class="delete-fold" data-index="${i}">×</button>
        </div>
      `;

      const deleteBtn = foldItem.querySelector('.delete-fold');
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteFold(i);
      });

      foldsList.appendChild(foldItem);
    });

    const nextStep = document.createElement('p');
    nextStep.style.cssText = 'color: #5a9fd4; font-size: 13px; text-align: center; padding: 10px; margin-top: 10px;';
    nextStep.textContent = `第 ${foldHistory.length + 1} 步：继续绘制折痕`;
    foldsList.appendChild(nextStep);
  }

  const phaseLabel = document.getElementById('phaseLabel');
  if (STATE.isAnimating) {
    phaseLabel.textContent = '折叠中...';
  } else {
    phaseLabel.textContent = `步骤：${foldHistory.length} / ${MAX_FOLDS}`;
  }
}

canvas.addEventListener('mousedown', (e) => {
  if (STATE.isFlying || STATE.isAnimating) return;

  const { x, y } = getCanvasCoords(e);

  if (e.shiftKey && !isDrawingFold) {
    if (foldHistory.length >= MAX_FOLDS) {
      playSound('error');
      return;
    }

    isDrawingFold = true;
    drawStartPoint = { x, y };
    pendingFold = {
      x1: x,
      y1: y,
      x2: x,
      y2: y,
    };
  } else if (!e.shiftKey) {
    for (let i = 0; i < foldHistory.length; i++) {
      const fold = foldHistory[i];
      const distToLine = pointToLineDistance(x, y, fold.x1, fold.y1, fold.x2, fold.y2);

      if (distToLine < 15) {
        isDragging = true;
        dragFoldIndex = i;
        render();
        break;
      }
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  const { x, y } = getCanvasCoords(e);

  if (isDrawingFold && pendingFold) {
    pendingFold.x2 = x;
    pendingFold.y2 = y;
    render();
  } else if (isDragging && dragFoldIndex >= 0) {
    const fold = foldHistory[dragFoldIndex];
    const dx = x - (fold.x1 + fold.x2) / 2;
    const dy = y - (fold.y1 + fold.y2) / 2;

    fold.x1 += dx;
    fold.y1 += dy;
    fold.x2 += dx;
    fold.y2 += dy;

    fold.x1 = clamp(fold.x1, PAPER_MARGIN, 800 - PAPER_MARGIN);
    fold.x2 = clamp(fold.x2, PAPER_MARGIN, 800 - PAPER_MARGIN);

    render();
  }
});

canvas.addEventListener('mouseup', () => {
  if (isDrawingFold && pendingFold) {
    const distance = Math.sqrt(
      Math.pow(pendingFold.x2 - pendingFold.x1, 2) +
      Math.pow(pendingFold.y2 - pendingFold.y1, 2)
    );

    if (distance > 30) {
      foldHistory.push({ ...pendingFold });
      STATE.phase = '待折叠';
      playSound('add');
    }

    pendingFold = null;
    isDrawingFold = false;
    drawStartPoint = null;
  }

  isDragging = false;
  dragFoldIndex = -1;
  render();
});

canvas.addEventListener('mouseleave', () => {
  if (isDrawingFold && pendingFold) {
    pendingFold = null;
    isDrawingFold = false;
    drawStartPoint = null;
  }
  isDragging = false;
  dragFoldIndex = -1;
  render();
});

canvas.addEventListener('mouseenter', () => {
  if (!STATE.isFlying && !STATE.isAnimating) {
    canvas.style.cursor = 'crosshair';
  }
});

function pointToLineDistance(px, py, x1, y1, x2, y2) {
  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;

  if (lenSq !== 0) {
    param = dot / lenSq;
  }

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = px - xx;
  const dy = py - yy;
  return Math.sqrt(dx * dx + dy * dy);
}

function deleteFold(index) {
  foldHistory.splice(index, 1);
  if (foldHistory.length === 0) {
    STATE.phase = '待设计';
  }
  playSound('delete');
  render();
}

function clearFolds() {
  foldHistory = [];
  pendingFold = null;
  STATE.phase = '待设计';
  playSound('reset');
  render();
}

function animateFold(foldIndex, onComplete) {
  STATE.isAnimating = true;
  STATE.phase = '折叠中';
  updateUI();

  const fold = foldHistory[foldIndex];
  const foldAngle = Math.atan2(fold.y2 - fold.y1, fold.x2 - fold.x1);
  let progress = 0;
  const animationDuration = 800;
  const startTime = performance.now();

  playSound('fold');

  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    progress = Math.min(1, elapsed / animationDuration);

    const eased = 1 - Math.pow(1 - progress, 3);

    drawPaper(foldHistory);
    drawFoldAnimation(fold, foldAngle, eased);

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      STATE.isAnimating = false;
      playSound('apply');
      
      if (onComplete) {
        onComplete();
      }
    }
  }

  requestAnimationFrame(animate);
}

function drawFoldAnimation(fold, foldAngle, progress) {
  const foldRotation = progress * Math.PI;
  const scaleY = Math.cos(foldRotation);
  const scaleX = 0.5 + Math.cos(foldRotation) * 0.5;
  const brightness = 0.9 + Math.abs(scaleY) * 0.1;

  ctx.save();
  ctx.translate(fold.x1, fold.y1);
  ctx.rotate(foldAngle);
  ctx.scale(scaleX, scaleY);

  ctx.beginPath();
  ctx.rect(-PAPER_WIDTH, -PAPER_HEIGHT * 2, PAPER_WIDTH * 3, PAPER_HEIGHT * 2);
  ctx.clip();

  ctx.fillStyle = scaleY >= 0 ? `rgba(245, 242, 238, ${brightness})` : `rgba(225, 220, 215, ${brightness})`;
  ctx.fillRect(-PAPER_WIDTH, -PAPER_HEIGHT * 2, PAPER_WIDTH * 3, PAPER_HEIGHT * 2);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  ctx.fillRect(-PAPER_WIDTH, -2, PAPER_WIDTH * 3, 4);

  ctx.restore();

  ctx.strokeStyle = FOLD_COLORS[foldHistory.length % FOLD_COLORS.length];
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.min(1, progress * 4);

  ctx.beginPath();
  ctx.moveTo(fold.x1, fold.y1);
  ctx.lineTo(fold.x2, fold.y2);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function applyFolds() {
  if (foldHistory.length === 0) return;

  if (foldHistory.length === MAX_FOLDS) {
    STATE.phase = '完成';
    STATE.currentFoldStep = MAX_FOLDS;
    updateUI();
    playSound('apply');
    return;
  }

  animateFold(foldHistory.length - 1, () => {
    STATE.currentFoldStep = foldHistory.length;
    STATE.phase = `步骤 ${foldHistory.length} 完成`;
    updateUI();
  });
}

function setPreset(type) {
  foldHistory = [];
  pendingFold = null;

  const presets = {
    '远程型': [
      { x1: 300, y1: 200, x2: 500, y2: 200 },
    ],
    '稳定型': [
      { x1: 250, y1: 220, x2: 550, y2: 220 },
    ],
    '机动型': [
      { x1: 200, y1: 240, x2: 600, y2: 240 },
    ],
  };

  const preset = presets[type];
  if (!preset) return;

  foldHistory = preset.map(f => ({ ...f }));
  STATE.phase = '待折叠';
  STATE.currentFoldStep = 1;

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.preset === type);
  });

  playSound('preset');
  render();
}

function launch() {
  if (STATE.isFlying || foldHistory.length < 2) return;

  STATE.isFlying = true;
  STATE.phase = '飞行中';
  render();

  playSound('takeoff');

  setTimeout(() => {
    STATE.phase = '滑翔';
    render();
    playSound('glide');
  }, 800);

  setTimeout(() => {
    STATE.phase = '落地';
    render();
    playSound('landing');
  }, 1800);

  setTimeout(() => {
    STATE.isFlying = false;
    STATE.phase = '完成';
    render();
  }, 2500);
}

const sounds = {};

function initSounds() {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  sounds.fold = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.3);
    osc.type = 'triangle';
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.4);
  };

  sounds.apply = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = 440;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.2);
  };

  sounds.add = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(520, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(680, audioCtx.currentTime + 0.1);
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  };

  sounds.delete = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(250, audioCtx.currentTime + 0.1);
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  };

  sounds.takeoff = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.3);
    osc.type = 'triangle';
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.4);
  };

  sounds.glide = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = 300;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  };

  sounds.landing = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.2);
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.25);
  };

  sounds.error = () => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = 150;
    osc.type = 'square';
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  };

  sounds.reset = sounds.error;
  sounds.preset = sounds.apply;
}

function playSound(name) {
  if (sounds[name]) {
    sounds[name]();
  }
}

document.getElementById('applyBtn').addEventListener('click', applyFolds);
document.getElementById('clearBtn').addEventListener('click', clearFolds);
document.getElementById('launchBtn').addEventListener('click', launch);

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setPreset(btn.dataset.preset);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    if (foldHistory.length > 0) {
      applyFolds();
    }
  }

  if (e.key === 'Escape') {
    clearFolds();
  }
});

initSounds();
render();

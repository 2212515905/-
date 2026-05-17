const MAX_FOLDS = 20;
const FOLD_COLORS = ['#5a9fd4', '#ff6b35', '#96ceb4'];

import * as THREE from 'three';

let appliedFolds = [];
let roundFolds = [];
let pendingFold = null;
let isDragging = false;
let dragFoldIndex = -1;
let dragFoldApplied = false;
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

const webglCanvas = document.getElementById('webglCanvas');
const canvas = document.getElementById('foldCanvas');
const ctx = canvas.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 800 / 450, 0.1, 4000);
camera.position.set(0, -PAPER_HEIGHT * 1.1, PAPER_HEIGHT * 1.15);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setSize(800, 450, false);
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

const CAMERA_VIEW_DIR = new THREE.Vector3(0, -1, 1).normalize();

const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
dirLight.position.set(-0.4, -0.6, 1);
scene.add(dirLight);

const paperTexture = createPaperTexture();
paperTexture.colorSpace = THREE.SRGBColorSpace;

const paperGeometry = new THREE.PlaneGeometry(PAPER_WIDTH, PAPER_HEIGHT, 60, 30);
const paperMaterial = new THREE.MeshStandardMaterial({
  map: paperTexture,
  roughness: 0.95,
  metalness: 0.0,
  side: THREE.DoubleSide,
});
const paperMesh = new THREE.Mesh(paperGeometry, paperMaterial);
paperMesh.position.set(0, 0, 0);
scene.add(paperMesh);

const paperBasePositions = new Float32Array(paperGeometry.attributes.position.array);
let paperWorkingPositions = new Float32Array(paperBasePositions.length);
let paperCommittedPositions = new Float32Array(paperBasePositions);

function getAllFolds() {
  return [...appliedFolds, ...roundFolds];
}

function syncRendererSize() {
  const rect = webglCanvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  fitCameraToPaper();
}

window.addEventListener('resize', syncRendererSize);
syncRendererSize();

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

function createPaperTexture() {
  const texCanvas = document.createElement('canvas');
  texCanvas.width = 512;
  texCanvas.height = 512;
  const tctx = texCanvas.getContext('2d');

  tctx.fillStyle = '#fbfaf7';
  tctx.fillRect(0, 0, texCanvas.width, texCanvas.height);

  const grad = tctx.createLinearGradient(0, 0, 0, texCanvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(240,235,225,0.55)');
  tctx.fillStyle = grad;
  tctx.fillRect(0, 0, texCanvas.width, texCanvas.height);

  tctx.strokeStyle = 'rgba(120, 110, 95, 0.08)';
  tctx.lineWidth = 1;
  for (let x = 0; x <= texCanvas.width; x += 64) {
    tctx.beginPath();
    tctx.moveTo(x, 0);
    tctx.lineTo(x, texCanvas.height);
    tctx.stroke();
  }
  for (let y = 0; y <= texCanvas.height; y += 64) {
    tctx.beginPath();
    tctx.moveTo(0, y);
    tctx.lineTo(texCanvas.width, y);
    tctx.stroke();
  }

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

function resetPaperToFlat() {
  paperGeometry.attributes.position.array.set(paperBasePositions);
  paperGeometry.attributes.position.needsUpdate = true;
  paperGeometry.computeVertexNormals();
  fitCameraToPaper();
}

function canvasToPaperXY(x, y) {
  const px = x - (PAPER_MARGIN + PAPER_WIDTH / 2);
  const py = (PAPER_MARGIN + PAPER_HEIGHT / 2) - y;
  return { x: px, y: py };
}

function foldSideOfPoint(fold, canvasX, canvasY) {
  const p1 = canvasToPaperXY(fold.x1, fold.y1);
  const p2 = canvasToPaperXY(fold.x2, fold.y2);
  const p = canvasToPaperXY(canvasX, canvasY);
  const dir2 = new THREE.Vector2(p2.x - p1.x, p2.y - p1.y);
  const cross = dir2.x * (p.y - p1.y) - dir2.y * (p.x - p1.x);
  return cross >= 0 ? 1 : -1;
}

function computeFoldSigns(fold) {
  const centerCanvasX = PAPER_MARGIN + PAPER_WIDTH / 2;
  const centerCanvasY = PAPER_MARGIN + PAPER_HEIGHT / 2;

  const centerSide = foldSideOfPoint(fold, centerCanvasX, centerCanvasY);
  const sideSign = -centerSide;

  const p1 = canvasToPaperXY(fold.x1, fold.y1);
  const p2 = canvasToPaperXY(fold.x2, fold.y2);
  const axis = new THREE.Vector3(p2.x - p1.x, p2.y - p1.y, 0);
  if (axis.lengthSq() < 1e-6) {
    return { sideSign, angleSign: 1 };
  }
  axis.normalize();

  const mid = new THREE.Vector3((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5, 0);
  const normal = new THREE.Vector3(-axis.y, axis.x, 0).normalize();
  const testPoint = mid.clone().addScaledVector(normal, sideSign * 20);
  const origin = new THREE.Vector3(p1.x, p1.y, 0);

  const delta = 0.35;
  const t1 = testPoint.clone().sub(origin).applyAxisAngle(axis, delta).add(origin);
  const angleSign = t1.z >= 0 ? 1 : -1;

  return { sideSign, angleSign };
}

function fitCameraToPaper() {
  paperGeometry.computeBoundingBox();
  const box = paperGeometry.boundingBox;
  if (!box) return;

  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);

  const vFovHalf = THREE.MathUtils.degToRad(camera.fov * 0.5);
  const hFovHalf = Math.atan(Math.tan(vFovHalf) * camera.aspect);

  const fitHeightDistance = (size.y * 0.5) / Math.tan(vFovHalf);
  const fitWidthDistance = (size.x * 0.5) / Math.tan(hFovHalf);
  const distance = Math.max(fitHeightDistance, fitWidthDistance) * 1.18;

  camera.position.copy(center).addScaledVector(CAMERA_VIEW_DIR, distance);
  camera.near = Math.max(0.1, distance / 100);
  camera.far = Math.max(4000, distance * 10);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

function applyFoldToPositions(basePositions, fold, angleRad, foldSideSign) {
  const p1 = canvasToPaperXY(fold.x1, fold.y1);
  const p2 = canvasToPaperXY(fold.x2, fold.y2);

  const axis = new THREE.Vector3(p2.x - p1.x, p2.y - p1.y, 0);
  if (axis.lengthSq() < 1e-6) {
    paperWorkingPositions.set(basePositions);
    return paperWorkingPositions;
  }
  axis.normalize();

  const origin = new THREE.Vector3(p1.x, p1.y, 0);
  const p0 = new THREE.Vector2(p1.x, p1.y);
  const dir2 = new THREE.Vector2(p2.x - p1.x, p2.y - p1.y);

  for (let i = 0; i < basePositions.length; i += 3) {
    const x = basePositions[i + 0];
    const y = basePositions[i + 1];
    const z = basePositions[i + 2];

    const cross = dir2.x * (y - p0.y) - dir2.y * (x - p0.x);
    const side = cross >= 0 ? 1 : -1;

    if (side === foldSideSign) {
      const v = new THREE.Vector3(x, y, z);
      v.sub(origin);
      v.applyAxisAngle(axis, angleRad);
      v.add(origin);
      paperWorkingPositions[i + 0] = v.x;
      paperWorkingPositions[i + 1] = v.y;
      paperWorkingPositions[i + 2] = v.z;
    } else {
      paperWorkingPositions[i + 0] = x;
      paperWorkingPositions[i + 1] = y;
      paperWorkingPositions[i + 2] = z;
    }
  }

  return paperWorkingPositions;
}

let rafId = null;
function tick() {
  renderer.render(scene, camera);
  rafId = requestAnimationFrame(tick);
}
tick();

function drawPaper(creases = []) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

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
  const color = FOLD_COLORS[index % FOLD_COLORS.length];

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
  const allFolds = getAllFolds();
  drawPaper(allFolds);

  if (pendingFold) {
    drawFoldLine(pendingFold, allFolds.length, true);
  }

  updateUI();
}

function updateUI() {
  const allFolds = getAllFolds();
  const applyBtn = document.getElementById('applyBtn');
  const clearBtn = document.getElementById('clearBtn');
  const launchBtn = document.getElementById('launchBtn');
  const presetBtns = document.querySelectorAll('.preset-btn');

  applyBtn.disabled = roundFolds.length === 0 || STATE.isFlying || STATE.isAnimating;
  launchBtn.disabled = allFolds.length < 2 || STATE.isFlying || STATE.isAnimating;
  clearBtn.disabled = allFolds.length === 0 || STATE.isFlying || STATE.isAnimating;
  presetBtns.forEach(btn => btn.disabled = STATE.isFlying);

  const foldsList = document.getElementById('foldsList');
  foldsList.innerHTML = '';

  if (allFolds.length === 0) {
    foldsList.innerHTML = '<p style="color: #968a7a; font-size: 13px; text-align: center; padding: 20px;">按住 Shift + 左键绘制折痕；一轮可以画多条，点击“应用折痕”一起折</p>';
  } else {
    if (appliedFolds.length > 0) {
      const appliedTitle = document.createElement('p');
      appliedTitle.style.cssText = 'color: #766959; font-size: 12px; text-align: center; padding: 8px 0; margin: 0;';
      appliedTitle.textContent = `已应用折痕：${appliedFolds.length}`;
      foldsList.appendChild(appliedTitle);
    }

    allFolds.forEach((fold, i) => {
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
    nextStep.textContent = `本轮待应用：${roundFolds.length} 条；总折痕：${allFolds.length}`;
    foldsList.appendChild(nextStep);
  }

  const phaseLabel = document.getElementById('phaseLabel');
  if (STATE.isAnimating) {
    phaseLabel.textContent = '折叠中...';
  } else {
    phaseLabel.textContent = `折痕：${getAllFolds().length} / ${MAX_FOLDS}`;
  }
}

canvas.addEventListener('mousedown', (e) => {
  if (STATE.isFlying || STATE.isAnimating) return;

  const { x, y } = getCanvasCoords(e);

  if (e.shiftKey && !isDrawingFold) {
    if (getAllFolds().length >= MAX_FOLDS) {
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
    const allFolds = getAllFolds();
    for (let i = 0; i < allFolds.length; i++) {
      const fold = allFolds[i];
      const distToLine = pointToLineDistance(x, y, fold.x1, fold.y1, fold.x2, fold.y2);

      if (distToLine < 15) {
        isDragging = true;
        dragFoldIndex = i;
        dragFoldApplied = i < appliedFolds.length;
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
    const { arr, idx } = getFoldRefByGlobalIndex(dragFoldIndex);
    const fold = arr[idx];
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
      const fold = { ...pendingFold };
      const signs = computeFoldSigns(fold);
      fold.sideSign = signs.sideSign;
      fold.angleSign = signs.angleSign;
      roundFolds.push(fold);
      STATE.phase = '待应用';
      playSound('add');
    }

    pendingFold = null;
    isDrawingFold = false;
    drawStartPoint = null;
  }

  if (isDragging && dragFoldApplied) {
    {
      const { arr, idx } = getFoldRefByGlobalIndex(dragFoldIndex);
      const fold = arr[idx];
      const signs = computeFoldSigns(fold);
      fold.sideSign = signs.sideSign;
      fold.angleSign = signs.angleSign;
    }
    rebuildCommittedGeometryFromApplied();
  }

  isDragging = false;
  dragFoldIndex = -1;
  dragFoldApplied = false;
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
  dragFoldApplied = false;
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

function getFoldRefByGlobalIndex(index) {
  if (index < appliedFolds.length) {
    return { arr: appliedFolds, idx: index, applied: true };
  }
  return { arr: roundFolds, idx: index - appliedFolds.length, applied: false };
}

function commitPositions(positions) {
  paperCommittedPositions = new Float32Array(positions);
  paperGeometry.attributes.position.array.set(paperCommittedPositions);
  paperGeometry.attributes.position.needsUpdate = true;
  paperGeometry.computeVertexNormals();
  fitCameraToPaper();
}

function rebuildCommittedGeometryFromApplied() {
  if (STATE.phase === '纸飞机已成型' && !STATE.isFlying && !STATE.isAnimating) {
    let base = new Float32Array(paperBasePositions);

    for (const fold of appliedFolds) {
      const signs = fold.sideSign && fold.angleSign ? fold : computeFoldSigns(fold);
      const positions = applyFoldToPositions(base, fold, signs.angleSign * Math.PI, signs.sideSign);
      base = new Float32Array(positions);
    }

    commitPositions(base);
    return;
  }

  resetPaperToFlat();
  paperCommittedPositions = new Float32Array(paperBasePositions);
}

function deleteFold(index) {
  const { arr, idx, applied } = getFoldRefByGlobalIndex(index);
  arr.splice(idx, 1);

  if (applied) {
    rebuildCommittedGeometryFromApplied();
  }

  if (getAllFolds().length === 0) {
    STATE.phase = '待设计';
  }
  playSound('delete');
  render();
}

function clearFolds() {
  appliedFolds = [];
  roundFolds = [];
  pendingFold = null;
  STATE.phase = '待设计';
  playSound('reset');
  resetPaperToFlat();
  paperCommittedPositions = new Float32Array(paperBasePositions);
  render();
}

function animateCreasePreviewSequence(folds, onComplete) {
  if (folds.length === 0) return;

  STATE.isAnimating = true;
  STATE.phase = '压折中';
  updateUI();

  let step = 0;

  const runStep = () => {
    if (step >= folds.length) {
      STATE.isAnimating = false;
      resetPaperToFlat();
      paperCommittedPositions = new Float32Array(paperBasePositions);
      playSound('apply');
      if (onComplete) onComplete();
      render();
      return;
    }

    const fold = folds[step];
    const signs = fold.sideSign && fold.angleSign ? fold : computeFoldSigns(fold);
    const base = new Float32Array(paperBasePositions);
    const startTime = performance.now();
    const duration = 900;

    playSound('fold');

    const animate = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const angle = signs.angleSign * Math.sin(eased * Math.PI) * Math.PI;

      const positions = applyFoldToPositions(base, fold, angle, signs.sideSign);
      paperGeometry.attributes.position.array.set(positions);
      paperGeometry.attributes.position.needsUpdate = true;
      paperGeometry.computeVertexNormals();

      drawPaper(getAllFolds());

      if (t < 1) {
        requestAnimationFrame(animate);
        return;
      }

      resetPaperToFlat();
      step += 1;
      runStep();
    };

    requestAnimationFrame(animate);
  };

  runStep();
}

function animateFoldSequence(folds, onComplete) {
  if (folds.length === 0) return;

  STATE.isAnimating = true;
  STATE.phase = '折叠中';
  updateUI();

  playSound('fold');

  let step = 0;

  const runStep = () => {
    if (step >= folds.length) {
      STATE.isAnimating = false;
      playSound('apply');
      if (onComplete) onComplete();
      render();
      return;
    }

    const fold = folds[step];
    const signs = fold.sideSign && fold.angleSign ? fold : computeFoldSigns(fold);
    const base = new Float32Array(paperCommittedPositions);
    const startTime = performance.now();
    const animationDuration = 850;

    const animate = (now) => {
      const t = Math.min(1, (now - startTime) / animationDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      const angle = signs.angleSign * eased * Math.PI;

      const positions = applyFoldToPositions(base, fold, angle, signs.sideSign);
      paperGeometry.attributes.position.array.set(positions);
      paperGeometry.attributes.position.needsUpdate = true;
      paperGeometry.computeVertexNormals();

      drawPaper(getAllFolds());

      if (t < 1) {
        requestAnimationFrame(animate);
        return;
      }

      commitPositions(positions);
      step += 1;
      playSound('fold');
      runStep();
    };

    requestAnimationFrame(animate);
  };

  runStep();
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

  ctx.strokeStyle = FOLD_COLORS[getAllFolds().length % FOLD_COLORS.length];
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
  if (roundFolds.length === 0 || STATE.isAnimating || STATE.isFlying) return;

  const foldsToApply = [...roundFolds];
  STATE.phase = '压折中';
  updateUI();

  animateCreasePreviewSequence(foldsToApply, () => {
    appliedFolds.push(...foldsToApply);
    roundFolds = [];
    STATE.currentFoldStep = appliedFolds.length;
    STATE.phase = '已压折';
    updateUI();
  });
}

function setPreset(type) {
  appliedFolds = [];
  roundFolds = [];
  pendingFold = null;
  resetPaperToFlat();
  paperCommittedPositions = new Float32Array(paperBasePositions);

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

  roundFolds = preset.map(f => {
    const fold = { ...f };
    const signs = computeFoldSigns(fold);
    fold.sideSign = signs.sideSign;
    fold.angleSign = signs.angleSign;
    return fold;
  });
  STATE.phase = '待应用';
  STATE.currentFoldStep = 0;

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.preset === type);
  });

  playSound('preset');
  render();
}

function launch() {
  const allFolds = getAllFolds();
  if (STATE.isFlying || STATE.isAnimating || allFolds.length < 2) return;

  STATE.isFlying = true;
  STATE.phase = '纸飞机成型中';
  updateUI();
  playSound('takeoff');

  resetPaperToFlat();
  paperCommittedPositions = new Float32Array(paperBasePositions);

  animateFoldSequence(allFolds, () => {
    appliedFolds = [...allFolds];
    roundFolds = [];
    STATE.isFlying = false;
    STATE.phase = '纸飞机已成型';
    updateUI();
    playSound('landing');
  });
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
    if (roundFolds.length > 0) {
      applyFolds();
    } else if (getAllFolds().length >= 2) {
      launch();
    }
  }

  if (e.key === 'Escape') {
    clearFolds();
  }
});

initSounds();
render();

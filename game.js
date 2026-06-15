const canvas = document.querySelector("#board");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = "high";
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const difficulty = document.querySelector("#difficulty");
const mapPicker = document.querySelector("#mapPicker");
const startBtn = document.querySelector("#startBtn");
const pauseBtn = document.querySelector("#pauseBtn");
const resetBtn = document.querySelector("#resetBtn");

const cells = 24;
const size = canvas.width / cells;
const mapConfigs = {
  orchard: {
    background: "assets/map-orchard.png",
    obstacles: [
      "assets/obstacle-orchard-1.png",
      "assets/obstacle-orchard-2.png",
      "assets/obstacle-orchard-3.png"
    ]
  },
  desert: {
    background: "assets/map-desert.png",
    obstacles: [
      "assets/obstacle-desert-1.png",
      "assets/obstacle-desert-2.png",
      "assets/obstacle-desert-3.png"
    ]
  },
  winter: {
    background: "assets/map-winter.png",
    obstacles: [
      "assets/obstacle-winter-1.png",
      "assets/obstacle-winter-2.png",
      "assets/obstacle-winter-3.png"
    ]
  }
};
const art = {
  maps: Object.fromEntries(
    Object.entries(mapConfigs).map(([key, config]) => [key, loadImage(config.background)])
  ),
  obstacles: Object.fromEntries(
    Object.entries(mapConfigs).map(([key, config]) => [
      key,
      config.obstacles.map((src) => loadImage(src))
    ])
  ),
  head: loadImage("assets/snake-head.png"),
  body: loadImage("assets/snake-body.png"),
  tail: loadImage("assets/snake-tail.png"),
  apple: loadImage("assets/apple.png")
};
const difficultyDelays = {
  easy: 160,
  normal: 120,
  hard: 80
};
const startSnake = [
  { x: 8, y: 12 },
  { x: 7, y: 12 },
  { x: 6, y: 12 }
];

let snake;
let food;
let direction;
let nextDirection;
let score;
let best = Number(localStorage.getItem("snake-best") || 0);
let running = false;
let paused = false;
let gameOver = false;
let tickTimer;
let touchStart = null;
let selectedDifficulty = "normal";
let selectedMap = "orchard";
let obstacles = [];

bestEl.textContent = best;
getAllImages().forEach((image) => {
  image.addEventListener("load", draw);
});

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

function getAllImages() {
  return [
    ...Object.values(art.maps),
    ...Object.values(art.obstacles).flat(),
    art.head,
    art.body,
    art.tail,
    art.apple
  ];
}

function resetGame() {
  snake = startSnake.map((part) => ({ ...part }));
  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  gameOver = false;
  paused = false;
  running = false;
  clearTimeout(tickTimer);
  placeObstacles();
  placeFood();
  updateScore();
  showOverlay("准备开始", "选择地图和难度后按空格或点击开始", true);
  draw();
}

function startGame() {
  if (gameOver) resetGame();
  if (running && !paused) return;
  running = true;
  paused = false;
  hideOverlay();
  scheduleTick();
}

function togglePause() {
  if (!running || gameOver) return;
  paused = !paused;
  if (paused) {
    clearTimeout(tickTimer);
    showOverlay("已暂停", "按空格继续");
  } else {
    hideOverlay();
    scheduleTick();
  }
}

function scheduleTick() {
  clearTimeout(tickTimer);
  tickTimer = setTimeout(() => {
    step();
    if (running && !paused && !gameOver) scheduleTick();
  }, getTickDelay());
}

function getTickDelay() {
  return difficultyDelays[selectedDifficulty];
}

function step() {
  direction = nextDirection;
  const head = snake[0];
  const nextHead = {
    x: head.x + direction.x,
    y: head.y + direction.y
  };
  const willEat = nextHead.x === food.x && nextHead.y === food.y;

  if (hitsWall(nextHead) || hitsSnake(nextHead, willEat) || hitsObstacle(nextHead)) {
    endGame();
    return;
  }

  snake.unshift(nextHead);
  if (willEat) {
    score += 10;
    if (score > best) {
      best = score;
      localStorage.setItem("snake-best", String(best));
    }
    updateScore();
    placeFood();
  } else {
    snake.pop();
  }

  draw();
}

function endGame() {
  gameOver = true;
  running = false;
  clearTimeout(tickTimer);
  draw();
  showOverlay("游戏结束", "可重新选择地图和难度，再按空格或点击开始", true);
}

function placeFood() {
  do {
    food = {
      x: Math.floor(Math.random() * cells),
      y: Math.floor(Math.random() * cells)
    };
  } while (occupiesSnake(food) || hitsObstacle(food));
}

function placeObstacles() {
  obstacles = [];
  const count = getObstacleCount();
  const obstacleImages = art.obstacles[selectedMap];
  let attempts = 0;

  while (obstacles.length < count && attempts < 600) {
    attempts += 1;
    const candidate = {
      x: 2 + Math.floor(Math.random() * (cells - 4)),
      y: 2 + Math.floor(Math.random() * (cells - 4)),
      type: Math.floor(Math.random() * obstacleImages.length)
    };

    if (occupiesSnake(candidate) || isNearStart(candidate) || hitsObstacle(candidate)) continue;
    obstacles.push(candidate);
  }
}

function getObstacleCount() {
  if (selectedDifficulty === "normal") return 6;
  if (selectedDifficulty === "hard") return 11;
  return 0;
}

function isNearStart(part) {
  return snake.some((segment) => Math.abs(segment.x - part.x) + Math.abs(segment.y - part.y) < 4);
}

function occupiesSnake(part) {
  return snake.some((segment) => segment.x === part.x && segment.y === part.y);
}

function setDirection(name) {
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const wanted = directions[name];
  if (!wanted) return;
  if (wanted.x + nextDirection.x === 0 && wanted.y + nextDirection.y === 0) return;
  nextDirection = wanted;
  if (!running) startGame();
}

function setDifficulty(level) {
  if (!difficultyDelays[level] || running) return;
  selectedDifficulty = level;
  document.querySelectorAll("[data-difficulty]").forEach((button) => {
    button.classList.toggle("active", button.dataset.difficulty === selectedDifficulty);
  });
  placeObstacles();
  placeFood();
  draw();
}

function setMap(mapName) {
  if (!mapConfigs[mapName] || running) return;
  selectedMap = mapName;
  document.querySelectorAll("[data-map]").forEach((button) => {
    button.classList.toggle("active", button.dataset.map === selectedMap);
  });
  placeObstacles();
  placeFood();
  draw();
}

function hitsWall(part) {
  return part.x < 0 || part.y < 0 || part.x >= cells || part.y >= cells;
}

function hitsSnake(part, growing) {
  const body = growing ? snake : snake.slice(0, -1);
  return body.some((segment) => segment.x === part.x && segment.y === part.y);
}

function hitsObstacle(part) {
  return obstacles.some((obstacle) => obstacle.x === part.x && obstacle.y === part.y);
}

function updateScore() {
  scoreEl.textContent = score;
  bestEl.textContent = best;
}

function showOverlay(title, text, showDifficulty = false) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  difficulty.classList.toggle("hidden", !showDifficulty);
  mapPicker.classList.toggle("hidden", !showDifficulty);
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function draw() {
  if (!snake || !food) return;
  drawMap();
  drawGrid();
  drawObstacles();
  drawFood();
  drawSnake();
}

function drawMap() {
  const mapImage = art.maps[selectedMap];
  if (mapImage.complete && mapImage.naturalWidth) {
    ctx.drawImage(mapImage, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(8, 35, 15, 0.12)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }

  ctx.fillStyle = "#4f9d38";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawObstacles() {
  const obstacleImages = art.obstacles[selectedMap];
  obstacles.forEach((obstacle) => {
    const image = obstacleImages[obstacle.type % obstacleImages.length];
    drawSprite(image, obstacle, 0, 1.62);
  });
}

function drawGrid() {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  for (let i = 1; i < cells; i += 1) {
    const pos = i * size;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvas.height);
    ctx.moveTo(0, pos);
    ctx.lineTo(canvas.width, pos);
    ctx.stroke();
  }
}

function drawSnake() {
  for (let index = snake.length - 1; index >= 0; index -= 1) {
    const part = snake[index];
    if (index === 0) {
      drawSprite(art.head, part, vectorAngle(direction), 2.05);
      continue;
    }

    if (index === snake.length - 1) {
      const beforeTail = snake[index - 1];
      const tailVector = {
        x: part.x - beforeTail.x,
        y: part.y - beforeTail.y
      };
      drawSprite(art.tail, part, vectorAngle(tailVector) - Math.PI, 1.72, {
        x: -tailVector.x * 0.22,
        y: -tailVector.y * 0.22
      });
      continue;
    }

    const previous = snake[index - 1];
    const next = snake[index + 1];
    const horizontal = previous.x !== next.x;
    drawSprite(art.body, part, horizontal ? 0 : Math.PI / 2, 1.45);
  }
}

function drawFood() {
  const cx = food.x * size + size / 2;
  const cy = food.y * size + size / 2;
  const drawSize = size * 1.7;
  if (art.apple.complete && art.apple.naturalWidth) {
    ctx.save();
    ctx.shadowColor = "rgba(70, 24, 12, 0.28)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(art.apple, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    ctx.restore();
    return;
  }

  ctx.fillStyle = "#ff3f3f";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawSprite(image, part, angle, scale, offset = { x: 0, y: 0 }) {
  const cx = part.x * size + size / 2 + offset.x * size;
  const cy = part.y * size + size / 2 + offset.y * size;
  const drawWidth = size * scale;
  const drawHeight = drawWidth * (image.naturalHeight || 1) / (image.naturalWidth || 1);

  if (!image.complete || !image.naturalWidth) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = "rgba(20, 45, 16, 0.26)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  ctx.restore();
}

function vectorAngle(vector) {
  return Math.atan2(vector.y, vector.x);
}

document.addEventListener("keydown", (event) => {
  const keyMap = {
    ArrowUp: "up",
    w: "up",
    W: "up",
    ArrowDown: "down",
    s: "down",
    S: "down",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right"
  };

  if (event.code === "Space") {
    event.preventDefault();
    if (!running || gameOver) startGame();
    else togglePause();
    return;
  }

  const dir = keyMap[event.key];
  if (dir) {
    event.preventDefault();
    setDirection(dir);
  }
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => setDirection(button.dataset.dir));
});

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
resetBtn.addEventListener("click", resetGame);
document.querySelectorAll("[data-difficulty]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    setDifficulty(button.dataset.difficulty);
  });
});
document.querySelectorAll("[data-map]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    setMap(button.dataset.map);
  });
});
canvas.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
canvas.addEventListener("touchend", (event) => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  setDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
}, { passive: true });

resetGame();

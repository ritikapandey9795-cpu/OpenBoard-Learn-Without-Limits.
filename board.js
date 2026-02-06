const AppState = {
  // Canvas & Context
  canvas: null,
  ctx: null,
  
  // Drawing State
  isDrawing: false,
  currentTool: 'pen',
  currentColor: '#000000',
  brushSize: 5,
  
  // Shape Drawing State
  startX: 0,
  startY: 0,
  isDrawingShape: false,
  
  // Text State
  textInputs: [],
  isTextMode: false,
  
  // History for Undo/Redo
  history: [],
  historyStep: -1,
  maxHistorySize: 50,
  
  // Settings
  gridEnabled: false,
  soundEnabled: true,
  theme: 'light',
  
  // Sound Context (for sound effects)
  audioContext: null
};

// ============================================
// DOM Elements
// ============================================

const elements = {
  welcomeScreen: document.getElementById('welcomeScreen'),
  app: document.getElementById('app'),
  startBtn: document.getElementById('startBtn'),
  canvas: document.getElementById('canvas'),
  gridOverlay: document.getElementById('gridOverlay'),
  
  // Toolbar
  toolBtns: document.querySelectorAll('.tool-btn'),
  colorPicker: document.getElementById('colorPicker'),
  colorInput: document.getElementById('colorInput'),
  brushSize: document.getElementById('brushSize'),
  brushSizeValue: document.getElementById('brushSizeValue'),
  
  // Action Buttons
  undoBtn: document.getElementById('undoBtn'),
  redoBtn: document.getElementById('redoBtn'),
  clearBtn: document.getElementById('clearBtn'),
  downloadBtn: document.getElementById('downloadBtn'),
  
  // Settings
  themeToggle: document.getElementById('themeToggle'),
  gridToggle: document.getElementById('gridToggle'),
  soundToggle: document.getElementById('soundToggle'),
  
  // Text Input
  textInputContainer: document.getElementById('textInputContainer'),
  textInput: document.getElementById('textInput'),
  textConfirmBtn: document.getElementById('textConfirmBtn'),
  textCancelBtn: document.getElementById('textCancelBtn'),
  
  // Modal
  shortcutsModal: document.getElementById('shortcutsModal'),
  closeShortcuts: document.getElementById('closeShortcuts'),
  
  // Footer
  footer: document.querySelector('.footer')
};

// ============================================
// Initialization
// ============================================

/**
 * Initialize the application
 */
function init() {
  setupCanvas();
  setupEventListeners();
  loadSettings();
  setupSound();
  setupWelcomeScreen();
  
  // Save initial canvas state
  saveState();
}

/**
 * Setup canvas and context
 */
function setupCanvas() {
  AppState.canvas = elements.canvas;
  AppState.ctx = AppState.canvas.getContext('2d');
  
  // Set canvas size
  resizeCanvas();
  
  // Set initial drawing styles
  AppState.ctx.strokeStyle = AppState.currentColor;
  AppState.ctx.lineWidth = AppState.brushSize;
  AppState.ctx.lineCap = 'round';
  AppState.ctx.lineJoin = 'round';
  
  // Listen for window resize
  window.addEventListener('resize', debounce(resizeCanvas, 250));
}

/**
 * Resize canvas to fit container
 */
function resizeCanvas() {
  const container = AppState.canvas.parentElement;
  if (!container || container.clientWidth === 0) return;
  
  const dpr = window.devicePixelRatio || 1;
  
  // Set display size (CSS size)
  AppState.canvas.style.width = container.clientWidth + 'px';
  AppState.canvas.style.height = container.clientHeight + 'px';
  
  // Set actual size (accounting for device pixel ratio)
  AppState.canvas.width = container.clientWidth * dpr;
  AppState.canvas.height = container.clientHeight * dpr;
  
  // Reset transform and scale context to account for DPR
  AppState.ctx.setTransform(1, 0, 0, 1, 0, 0);
  AppState.ctx.scale(dpr, dpr);
  
  // Restore drawing styles
  AppState.ctx.strokeStyle = AppState.currentColor;
  AppState.ctx.fillStyle = AppState.currentColor;
  AppState.ctx.lineWidth = AppState.brushSize;
  AppState.ctx.lineCap = 'round';
  AppState.ctx.lineJoin = 'round';
  
  // Redraw canvas from history if available
  restoreCanvas();
  
  // Save initial state if no history exists
  if (AppState.history.length === 0) {
    saveState();
  }
}

/**
 * Setup all event listeners
 */
function setupEventListeners() {
  // Welcome Screen
  elements.startBtn.addEventListener('click', startApp);
  
  // Tool Selection
  elements.toolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.tool;
      selectTool(tool);
    });
  });
  
  // Color Controls
  elements.colorPicker.addEventListener('input', (e) => {
    AppState.currentColor = e.target.value;
    elements.colorInput.value = e.target.value;
    AppState.ctx.strokeStyle = AppState.currentColor;
    AppState.ctx.fillStyle = AppState.currentColor;
    playSound('click');
  });
  
  elements.colorInput.addEventListener('input', (e) => {
    const color = e.target.value;
    if (isValidColor(color)) {
      AppState.currentColor = color;
      elements.colorPicker.value = color;
      AppState.ctx.strokeStyle = AppState.currentColor;
      AppState.ctx.fillStyle = AppState.currentColor;
    }
  });
  
  // Brush Size
  elements.brushSize.addEventListener('input', (e) => {
    AppState.brushSize = parseInt(e.target.value);
    elements.brushSizeValue.textContent = `${AppState.brushSize}px`;
    AppState.ctx.lineWidth = AppState.brushSize;
  });
  
  // Canvas Drawing Events
  AppState.canvas.addEventListener('mousedown', startDrawing);
  AppState.canvas.addEventListener('mousemove', draw);
  AppState.canvas.addEventListener('mouseup', stopDrawing);
  AppState.canvas.addEventListener('mouseout', stopDrawing);
  
  // Prevent text input from closing when clicking canvas (only if text tool is not active)
  AppState.canvas.addEventListener('click', (e) => {
    if (AppState.currentTool !== 'text') {
      elements.textInputContainer.classList.add('hidden');
    }
  });
  
  // Touch Events for Mobile
  AppState.canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
  AppState.canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
  AppState.canvas.addEventListener('touchend', handleTouchEnd);
  
  // Action Buttons
  elements.undoBtn.addEventListener('click', undo);
  elements.redoBtn.addEventListener('click', redo);
  elements.clearBtn.addEventListener('click', clearCanvas);
  elements.downloadBtn.addEventListener('click', downloadCanvas);
  
  // Settings
  elements.themeToggle.addEventListener('click', toggleTheme);
  elements.gridToggle.addEventListener('click', toggleGrid);
  elements.soundToggle.addEventListener('click', toggleSound);
  
  // Text Tool
  elements.textConfirmBtn.addEventListener('click', confirmText);
  elements.textCancelBtn.addEventListener('click', cancelText);
  elements.textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      confirmText();
    } else if (e.key === 'Escape') {
      cancelText();
    }
  });
  
  // Prevent text input from closing when clicking inside
  elements.textInputContainer.addEventListener('click', (e) => {
    e.stopPropagation();
  });
  
  // Keyboard Shortcuts
  document.addEventListener('keydown', handleKeyboardShortcuts);
  elements.closeShortcuts.addEventListener('click', () => {
    elements.shortcutsModal.classList.add('hidden');
  });
  
  // Click outside modal to close
  elements.shortcutsModal.addEventListener('click', (e) => {
    if (e.target === elements.shortcutsModal) {
      elements.shortcutsModal.classList.add('hidden');
    }
  });
}

/**
 * Setup welcome screen
 */
function setupWelcomeScreen() {
  // Check if user has visited before
  const hasVisited = localStorage.getItem('openboard_visited');
  if (hasVisited) {
    startApp();
  }
}

/**
 * Start the application (hide welcome screen)
 */
function startApp() {
  elements.welcomeScreen.classList.add('hidden');
  elements.app.classList.remove('hidden');
  localStorage.setItem('openboard_visited', 'true');
  playSound('start');
}

/**
 * Setup sound context
 */
function setupSound() {
  try {
    AppState.audioContext = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    console.warn('Audio context not supported');
  }
}

/**
 * Load saved settings from localStorage
 */
function loadSettings() {
  const savedTheme = localStorage.getItem('openboard_theme');
  const savedGrid = localStorage.getItem('openboard_grid');
  const savedSound = localStorage.getItem('openboard_sound');
  
  if (savedTheme) {
    AppState.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon();
  }
  
  if (savedGrid === 'true') {
    AppState.gridEnabled = true;
    elements.gridOverlay.classList.remove('hidden');
    elements.gridToggle.classList.add('active');
  } else {
    elements.gridToggle.classList.remove('active');
  }
  
  if (savedSound === 'false') {
    AppState.soundEnabled = false;
    elements.soundToggle.classList.remove('active');
  } else {
    AppState.soundEnabled = true;
    elements.soundToggle.classList.add('active');
  }
}

// ============================================
// Tool Selection
// ============================================

/**
 * Select a drawing tool
 */
function selectTool(tool) {
  AppState.currentTool = tool;
  
  // Update UI
  elements.toolBtns.forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.tool === tool) {
      btn.classList.add('active');
    }
  });
  
  // Update cursor
  if (tool === 'text') {
    AppState.canvas.style.cursor = 'text';
    AppState.isTextMode = true;
  } else {
    AppState.canvas.style.cursor = 'crosshair';
    AppState.isTextMode = false;
    elements.textInputContainer.classList.add('hidden');
  }
  
  // Ensure drawing styles are set
  AppState.ctx.strokeStyle = AppState.currentColor;
  AppState.ctx.fillStyle = AppState.currentColor;
  AppState.ctx.lineWidth = AppState.brushSize;
  
  playSound('click');
}

// ============================================
// Drawing Functions
// ============================================

/**
 * Get mouse/touch coordinates relative to canvas
 * Returns coordinates in display pixels (not scaled by DPR)
 * because context is already scaled
 */
function getCoordinates(e) {
  const rect = AppState.canvas.getBoundingClientRect();
  
  if (e.touches) {
    return {
      x: e.touches[0].clientX - rect.left,
      y: e.touches[0].clientY - rect.top
    };
  }
  
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

/**
 * Start drawing
 */
function startDrawing(e) {
  e.preventDefault();
  
  if (AppState.currentTool === 'text') {
    handleTextClick(e);
    return;
  }
  
  const coords = getCoordinates(e);
  AppState.isDrawing = true;
  AppState.startX = coords.x;
  AppState.startY = coords.y;
  
  if (['rectangle', 'circle', 'line', 'arrow'].includes(AppState.currentTool)) {
    AppState.isDrawingShape = true;
    saveState(); // Save state before drawing shape
  } else {
    AppState.ctx.beginPath();
    AppState.ctx.moveTo(coords.x, coords.y);
  }
  
  playSound('draw');
}

/**
 * Draw on canvas
 */
function draw(e) {
  if (!AppState.isDrawing) return;
  
  e.preventDefault();
  const coords = getCoordinates(e);
  
  if (AppState.isDrawingShape) {
    // Shape tools draw on mouseup, so we just return here
    return;
  }

  if (AppState.currentTool === 'pen') {
    AppState.ctx.strokeStyle = AppState.currentColor;
    AppState.ctx.lineWidth = AppState.brushSize;
    AppState.ctx.lineTo(coords.x, coords.y);
    AppState.ctx.stroke();
  } else if (AppState.currentTool === 'eraser') {
    AppState.ctx.globalCompositeOperation = 'destination-out';
    AppState.ctx.lineWidth = AppState.brushSize;
    AppState.ctx.lineTo(coords.x, coords.y);
    AppState.ctx.stroke();
    AppState.ctx.globalCompositeOperation = 'source-over';
  }
}

/**
 * Stop drawing
 */
function stopDrawing(e) {
  if (!AppState.isDrawing) return;
  
  e.preventDefault();
  
  if (AppState.isDrawingShape) {
    const coords = getCoordinates(e);
    drawShape(AppState.startX, AppState.startY, coords.x, coords.y);
    AppState.isDrawingShape = false;
    saveState();
  } else if (AppState.currentTool === 'pen' || AppState.currentTool === 'eraser') {
    saveState();
  }
  
  AppState.isDrawing = false;
  AppState.ctx.beginPath();
}

/**
 * Draw shapes (rectangle, circle, line, arrow)
 */
function drawShape(x1, y1, x2, y2) {
  AppState.ctx.save();
  AppState.ctx.strokeStyle = AppState.currentColor;
  AppState.ctx.fillStyle = AppState.currentColor;
  AppState.ctx.lineWidth = AppState.brushSize;
  
  switch (AppState.currentTool) {
    case 'rectangle':
      const width = x2 - x1;
      const height = y2 - y1;
      AppState.ctx.strokeRect(x1, y1, width, height);
      break;
      
    case 'circle':
      const radius = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
      AppState.ctx.beginPath();
      AppState.ctx.arc(x1, y1, radius, 0, Math.PI * 2);
      AppState.ctx.stroke();
      break;
      
    case 'line':
      AppState.ctx.beginPath();
      AppState.ctx.moveTo(x1, y1);
      AppState.ctx.lineTo(x2, y2);
      AppState.ctx.stroke();
      break;
      
    case 'arrow':
      drawArrow(x1, y1, x2, y2);
      break;
  }
  
  AppState.ctx.restore();
}

/**
 * Draw an arrow
 */
function drawArrow(x1, y1, x2, y2) {
  const headlen = 15;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  
  // Draw line
  AppState.ctx.beginPath();
  AppState.ctx.moveTo(x1, y1);
  AppState.ctx.lineTo(x2, y2);
  AppState.ctx.stroke();
  
  // Draw arrowhead
  AppState.ctx.beginPath();
  AppState.ctx.moveTo(x2, y2);
  AppState.ctx.lineTo(
    x2 - headlen * Math.cos(angle - Math.PI / 6),
    y2 - headlen * Math.sin(angle - Math.PI / 6)
  );
  AppState.ctx.moveTo(x2, y2);
  AppState.ctx.lineTo(
    x2 - headlen * Math.cos(angle + Math.PI / 6),
    y2 - headlen * Math.sin(angle + Math.PI / 6)
  );
  AppState.ctx.stroke();
}

// ============================================
// Text Tool
// ============================================

/**
 * Handle text tool click
 */
function handleTextClick(e) {
  e.preventDefault();
  e.stopPropagation();
  
  const containerRect = AppState.canvas.parentElement.getBoundingClientRect();
  const coords = getCoordinates(e);
  
  // Position relative to canvas container
  const displayX = e.clientX - containerRect.left;
  const displayY = e.clientY - containerRect.top;
  
  // Ensure text input stays within container bounds
  const maxX = Math.max(0, containerRect.width - 320); // min-width of text container + padding
  const maxY = Math.max(0, containerRect.height - 150);
  
  elements.textInputContainer.style.left = `${Math.min(Math.max(10, displayX), maxX)}px`;
  elements.textInputContainer.style.top = `${Math.min(Math.max(10, displayY), maxY)}px`;
  elements.textInputContainer.classList.remove('hidden');
  
  // Small delay to ensure container is visible before focusing
  setTimeout(() => {
    elements.textInput.focus();
    elements.textInput.value = '';
  }, 10);
  
  // Store position for text rendering
  AppState.textInputPosition = coords;
}

/**
 * Confirm and add text to canvas
 */
function confirmText() {
  const text = elements.textInput.value.trim();
  if (text && AppState.textInputPosition) {
    AppState.ctx.save();
    AppState.ctx.fillStyle = AppState.currentColor;
    AppState.ctx.font = `bold ${Math.max(12, AppState.brushSize * 3)}px Arial`;
    AppState.ctx.textBaseline = 'top';
    AppState.ctx.fillText(text, AppState.textInputPosition.x, AppState.textInputPosition.y);
    AppState.ctx.restore();
    saveState();
    playSound('click');
  }
  
  elements.textInputContainer.classList.add('hidden');
  AppState.textInputPosition = null;
}

/**
 * Cancel text input
 */
function cancelText() {
  elements.textInputContainer.classList.add('hidden');
  playSound('click');
}

// ============================================
// Undo/Redo System
// ============================================

/**
 * Save current canvas state to history
 */
function saveState() {
  try {
    // Remove any states after current step (for redo)
    AppState.history = AppState.history.slice(0, AppState.historyStep + 1);
    
    // Save current state
    const imageData = AppState.ctx.getImageData(0, 0, AppState.canvas.width, AppState.canvas.height);
    AppState.history.push(imageData);
    
    // Limit history size
    if (AppState.history.length > AppState.maxHistorySize) {
      AppState.history.shift();
    } else {
      AppState.historyStep++;
    }
    
    updateUndoRedoButtons();
  } catch (e) {
    console.warn('Could not save state:', e);
  }
}

/**
 * Restore canvas from history
 */
function restoreCanvas() {
  try {
    if (AppState.history.length > 0 && AppState.historyStep >= 0 && AppState.historyStep < AppState.history.length) {
      const imageData = AppState.history[AppState.historyStep];
      // Check if imageData dimensions match current canvas
      if (imageData.width === AppState.canvas.width && imageData.height === AppState.canvas.height) {
        AppState.ctx.putImageData(imageData, 0, 0);
      } else {
        // Dimensions don't match, clear canvas
        const dpr = window.devicePixelRatio || 1;
        const displayWidth = AppState.canvas.width / dpr;
        const displayHeight = AppState.canvas.height / dpr;
        AppState.ctx.clearRect(0, 0, displayWidth, displayHeight);
      }
    } else {
      // Clear canvas if no history
      const dpr = window.devicePixelRatio || 1;
      const displayWidth = AppState.canvas.width / dpr;
      const displayHeight = AppState.canvas.height / dpr;
      AppState.ctx.clearRect(0, 0, displayWidth, displayHeight);
    }
  } catch (e) {
    console.warn('Could not restore canvas:', e);
    // Clear canvas on error
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = AppState.canvas.width / dpr;
    const displayHeight = AppState.canvas.height / dpr;
    AppState.ctx.clearRect(0, 0, displayWidth, displayHeight);
  }
}

/**
 * Undo last action
 */
function undo() {
  if (AppState.historyStep > 0) {
    AppState.historyStep--;
    restoreCanvas();
    updateUndoRedoButtons();
    playSound('click');
  }
}

/**
 * Redo last undone action
 */
function redo() {
  if (AppState.historyStep < AppState.history.length - 1) {
    AppState.historyStep++;
    restoreCanvas();
    updateUndoRedoButtons();
    playSound('click');
  }
}

/**
 * Update undo/redo button states
 */
function updateUndoRedoButtons() {
  elements.undoBtn.disabled = AppState.historyStep <= 0;
  elements.redoBtn.disabled = AppState.historyStep >= AppState.history.length - 1;
  
  if (elements.undoBtn.disabled) {
    elements.undoBtn.style.opacity = '0.5';
    elements.undoBtn.style.cursor = 'not-allowed';
  } else {
    elements.undoBtn.style.opacity = '1';
    elements.undoBtn.style.cursor = 'pointer';
  }
  
  if (elements.redoBtn.disabled) {
    elements.redoBtn.style.opacity = '0.5';
    elements.redoBtn.style.cursor = 'not-allowed';
  } else {
    elements.redoBtn.style.opacity = '1';
    elements.redoBtn.style.cursor = 'pointer';
  }
}

// ============================================
// Canvas Actions
// ============================================

/**
 * Clear the entire canvas
 */
function clearCanvas() {
  if (confirm('Are you sure you want to clear the canvas?')) {
    AppState.ctx.clearRect(0, 0, AppState.canvas.width, AppState.canvas.height);
    saveState();
    playSound('clear');
  }
}

/**
 * Download canvas as PNG image
 */
function downloadCanvas() {
  const link = document.createElement('a');
  link.download = `openboard-${Date.now()}.png`;
  link.href = AppState.canvas.toDataURL('image/png');
  link.click();
  playSound('download');
}

// ============================================
// Settings
// ============================================

/**
 * Toggle dark/light theme
 */
function toggleTheme() {
  AppState.theme = AppState.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', AppState.theme);
  localStorage.setItem('openboard_theme', AppState.theme);
  updateThemeIcon();
  playSound('click');
}

/**
 * Update theme toggle icon
 */
function updateThemeIcon() {
  const icon = elements.themeToggle.querySelector('.theme-icon');
  icon.textContent = AppState.theme === 'light' ? '🌙' : '☀️';
}

/**
 * Toggle grid background
 */
function toggleGrid() {
  AppState.gridEnabled = !AppState.gridEnabled;
  if (AppState.gridEnabled) {
    elements.gridOverlay.classList.remove('hidden');
    elements.gridToggle.classList.add('active');
  } else {
    elements.gridOverlay.classList.add('hidden');
    elements.gridToggle.classList.remove('active');
  }
  localStorage.setItem('openboard_grid', AppState.gridEnabled.toString());
  playSound('click');
}

/**
 * Toggle sound effects
 */
function toggleSound() {
  AppState.soundEnabled = !AppState.soundEnabled;
  if (AppState.soundEnabled) {
    elements.soundToggle.classList.add('active');
  } else {
    elements.soundToggle.classList.remove('active');
  }
  localStorage.setItem('openboard_sound', AppState.soundEnabled.toString());
  playSound('click');
}

// ============================================
// Sound Effects
// ============================================

/**
 * Play sound effect
 */
function playSound(type) {
  if (!AppState.soundEnabled || !AppState.audioContext) return;
  
  const oscillator = AppState.audioContext.createOscillator();
  const gainNode = AppState.audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(AppState.audioContext.destination);
  
  // Different frequencies for different actions
  const frequencies = {
    click: 800,
    draw: 400,
    clear: 200,
    download: 600,
    start: 500
  };
  
  oscillator.frequency.value = frequencies[type] || 500;
  oscillator.type = 'sine';
  
  gainNode.gain.setValueAtTime(0.1, AppState.audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, AppState.audioContext.currentTime + 0.1);
  
  oscillator.start(AppState.audioContext.currentTime);
  oscillator.stop(AppState.audioContext.currentTime + 0.1);
}

// ============================================
// Touch Event Handlers
// ============================================

/**
 * Handle touch start
 */
function handleTouchStart(e) {
  e.preventDefault();
  const touch = e.touches[0];
  const mouseEvent = new MouseEvent('mousedown', {
    clientX: touch.clientX,
    clientY: touch.clientY
  });
  AppState.canvas.dispatchEvent(mouseEvent);
}

/**
 * Handle touch move
 */
function handleTouchMove(e) {
  e.preventDefault();
  const touch = e.touches[0];
  const mouseEvent = new MouseEvent('mousemove', {
    clientX: touch.clientX,
    clientY: touch.clientY
  });
  AppState.canvas.dispatchEvent(mouseEvent);
}

/**
 * Handle touch end
 */
function handleTouchEnd(e) {
  e.preventDefault();
  const mouseEvent = new MouseEvent('mouseup', {});
  AppState.canvas.dispatchEvent(mouseEvent);
}

// ============================================
// Keyboard Shortcuts
// ============================================

/**
 * Handle keyboard shortcuts
 */
function handleKeyboardShortcuts(e) {
  // Don't trigger shortcuts when typing in input fields
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
    return;
  }
  
  // Ctrl/Cmd combinations
  if (e.ctrlKey || e.metaKey) {
    switch (e.key.toLowerCase()) {
      case 'z':
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        break;
      case 'y':
        e.preventDefault();
        redo();
        break;
      case 's':
        e.preventDefault();
        downloadCanvas();
        break;
    }
    return;
  }
  
  // Single key shortcuts
  switch (e.key.toLowerCase()) {
    case 'p':
      e.preventDefault();
      selectTool('pen');
      break;
    case 'e':
      e.preventDefault();
      selectTool('eraser');
      break;
    case 'r':
      e.preventDefault();
      selectTool('rectangle');
      break;
    case 'c':
      e.preventDefault();
      selectTool('circle');
      break;
    case 'l':
      e.preventDefault();
      selectTool('line');
      break;
    case 'a':
      e.preventDefault();
      selectTool('arrow');
      break;
    case 't':
      e.preventDefault();
      selectTool('text');
      break;
    case '?':
      e.preventDefault();
      elements.shortcutsModal.classList.remove('hidden');
      break;
    case 'escape':
      elements.shortcutsModal.classList.add('hidden');
      elements.textInputContainer.classList.add('hidden');
      break;
  }
}

// ============================================
// Utility Functions
// ============================================

/**
 * Check if color string is valid
 */
function isValidColor(color) {
  const s = new Option().style;
  s.color = color;
  return s.color !== '';
}

/**
 * Debounce function
 */
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// ============================================
// Initialize Application
// ============================================

// Wait for DOM to be fully loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

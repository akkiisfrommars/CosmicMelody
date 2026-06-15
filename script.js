const canvas = document.getElementById('starfieldCanvas');
const ctx = canvas.getContext('2d');
const playPauseButton = document.getElementById('playPauseButton');
const saveButton = document.getElementById('saveButton');
const loadButton = document.getElementById('loadButton');
const colorModeSelect = document.getElementById('colorMode');

let stars = [];
let entities = [];
let animationFrameId;
let isPlaying = false;

const STAR_COUNT = 300;
const ENTITY_COUNT = 5;
const MAX_ENTITY_SPEED = 1;
const MAX_ENTITY_SIZE = 5;
const MIN_ENTITY_SIZE = 2;
const MAX_TRAIL_LENGTH = 50;

// Audio context setup
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let oscillators = [];

// --- Utility Functions ---

function getRandom(min, max) {
    return Math.random() * (max - min) + min;
}

function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function distance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2));
}

// --- Starfield Generation ---

class Star {
    constructor(x, y, radius, color) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
}

function createStars() {
    stars = [];
    for (let i = 0; i < STAR_COUNT; i++) {
        const x = getRandom(0, canvas.width);
        const y = getRandom(0, canvas.height);
        const radius = getRandom(0.5, 2);
        const color = `rgba(255, 255, 255, ${getRandom(0.5, 1)})`;
        stars.push(new Star(x, y, radius, color));
    }
}

function drawStars() {
    stars.forEach(star => star.draw());
}

// --- Celestial Entity Generation ---

class CelestialEntity {
    constructor(id) {
        this.id = id;
        this.x = getRandom(0, canvas.width);
        this.y = getRandom(0, canvas.height);
        this.size = getRandom(MIN_ENTITY_SIZE, MAX_ENTITY_SIZE);
        this.speed = getRandom(0.1, MAX_ENTITY_SPEED);
        this.angle = getRandom(0, Math.PI * 2);
        this.color = this.generateColor();
        this.trail = [];
        this.oscillator = null;
        this.frequency = this.generateFrequency();
        this.gainNode = null;
    }

    generateColor() {
        const colorMode = colorModeSelect.value;
        switch (colorMode) {
            case 'galaxy':
                return `hsl(${getRandom(0, 360)}, ${getRandom(50, 100)}%, ${getRandom(50, 80)}%)`;
            case 'nebula':
                return `rgba(${getRandom(100, 255)}, ${getRandom(50, 150)}, ${getRandom(150, 255)}, ${getRandom(0.5, 0.9)})`;
            case 'normal':
            default:
                return `hsl(${getRandom(0, 360)}, 100%, 70%)`;
        }
    }

    generateFrequency() {
        // Map entity size and position to musical frequency
        // Simple mapping: higher position = higher pitch
        const minFreq = 100;
        const maxFreq = 1000;
        const normalizedY = (canvas.height - this.y) / canvas.height;
        return minFreq + normalizedY * (maxFreq - minFreq);
    }

    move() {
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;

        // Wrap around edges
        if (this.x < 0) this.x = canvas.width;
        if (this.x > canvas.width) this.x = 0;
        if (this.y < 0) this.y = canvas.height;
        if (this.y > canvas.height) this.y = 0;

        // Update trail
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > MAX_TRAIL_LENGTH) {
            this.trail.shift();
        }
    }

    draw() {
        // Draw trail
        ctx.beginPath();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = this.size / 2;
        ctx.lineCap = 'round';
        ctx.moveTo(this.trail[0].x, this.trail[0].y);
        for (let i = 1; i < this.trail.length; i++) {
            ctx.lineTo(this.trail[i].x, this.trail[i].y);
        }
        ctx.stroke();

        // Draw entity
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
    }

    startSound() {
        if (!this.oscillator) {
            this.oscillator = audioContext.createOscillator();
            this.gainNode = audioContext.createGain();

            this.oscillator.type = 'sine'; // Simple sine wave
            this.oscillator.frequency.setValueAtTime(this.frequency, audioContext.currentTime);
            this.gainNode.gain.setValueAtTime(0.5, audioContext.currentTime); // Set initial volume

            this.oscillator.connect(this.gainNode);
            this.gainNode.connect(audioContext.destination);
            this.oscillator.start();
        }
    }

    stopSound() {
        if (this.oscillator) {
            this.gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.5);
            setTimeout(() => {
                if (this.oscillator) {
                    this.oscillator.stop();
                    this.oscillator = null;
                    this.gainNode = null;
                }
            }, 500);
        }
    }

    updateSound() {
        if (this.oscillator) {
            this.frequency = this.generateFrequency();
            this.oscillator.frequency.setValueAtTime(this.frequency, audioContext.currentTime);
        }
    }
}

function createEntities() {
    entities = [];
    for (let i = 0; i < ENTITY_COUNT; i++) {
        entities.push(new CelestialEntity(i));
    }
}

// --- Animation Loop ---

function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawStars();

    entities.forEach(entity => {
        entity.move();
        entity.draw();
        if (isPlaying) {
            entity.updateSound();
        }
    });

    animationFrameId = requestAnimationFrame(animate);
}

// --- Controls and State Management ---

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    createStars(); // Recreate stars to fit new dimensions
    entities.forEach(entity => {
        // Ensure entities stay within bounds after resize
        entity.x = Math.max(0, Math.min(canvas.width, entity.x));
        entity.y = Math.max(0, Math.min(canvas.height, entity.y));
    });
}

function togglePlayPause() {
    isPlaying = !isPlaying;
    playPauseButton.textContent = isPlaying ? 'Pause' : 'Play';

    if (isPlaying) {
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        entities.forEach(entity => entity.startSound());
        if (!animationFrameId) {
            animate();
        }
    } else {
        entities.forEach(entity => entity.stopSound());
        // Keep animation running for visual, but stop sound generation
    }
}

function saveComposition() {
    const composition = {
        entities: entities.map(e => ({
            x: e.x,
            y: e.y,
            size: e.size,
            speed: e.speed,
            angle: e.angle,
            color: e.color,
            trail: e.trail
        })),
        colorMode: colorModeSelect.value
    };
    localStorage.setItem('celestialComposition', JSON.stringify(composition));
    alert('Composition saved!');
}

function loadComposition() {
    const savedComposition = localStorage.getItem('celestialComposition');
    if (savedComposition) {
        const composition = JSON.parse(savedComposition);
        entities = composition.entities.map((data, index) => {
            const entity = new CelestialEntity(index);
            Object.assign(entity, data);
            entity.trail = data.trail || []; // Ensure trail is loaded
            // Recreate audio nodes if they were stopped
            if (isPlaying) {
                entity.startSound();
                entity.frequency = entity.generateFrequency(); // Recalculate frequency based on loaded position
                entity.oscillator.frequency.setValueAtTime(entity.frequency, audioContext.currentTime);
            }
            return entity;
        });
        colorModeSelect.value = composition.colorMode || 'normal';
        alert('Composition loaded!');
        if (!isPlaying) {
            // If not playing, ensure visuals are updated with loaded state
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawStars();
            entities.forEach(entity => entity.draw());
        }
    } else {
        alert('No saved composition found.');
    }
}

function handleColorModeChange() {
    const colorMode = colorModeSelect.value;
    entities.forEach(entity => {
        entity.color = entity.generateColor();
    });
}

// --- Initialization ---

function init() {
    resizeCanvas(); // Set initial canvas size
    createStars();
    createEntities();

    playPauseButton.addEventListener('click', togglePlayPause);
    saveButton.addEventListener('click', saveComposition);
    loadButton.addEventListener('click', loadComposition);
    colorModeSelect.addEventListener('change', handleColorModeChange);
    window.addEventListener('resize', resizeCanvas);

    // Initial draw
    animate(); // Start the animation loop
}

// Ensure audio context starts on user interaction
function startAudio() {
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log('Audio resumed successfully');
            // Optionally start playing immediately after resume
            // togglePlayPause(); 
        });
    }
}

// Add a click listener to the body to start audio on first interaction
document.body.addEventListener('click', startAudio, { once: true });

init();

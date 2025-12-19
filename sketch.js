let bodies = [];
const G = 1; 
let startMouse;
let currentMode = 'PLANET';
let collisionsEnabled = true;
let selectedColor = '#64C8FF';
const swatches = ['#64C8FF', '#FFC832', '#FF6464', '#64FF64', '#C864FF', '#FF64C8', '#FFFFFF', '#FFA500', '#00FFCC', '#BADA55'];

function setup() {
    createCanvas(windowWidth - 280, windowHeight).position(280, 0);
    const container = document.getElementById('picker');
    swatches.forEach((c, i) => {
        let s = document.createElement('div');
        s.className = 'swatch' + (i === 0 ? ' selected' : '');
        s.style.backgroundColor = c;
        s.onclick = () => {
            selectedColor = c;
            document.querySelectorAll('.swatch').forEach(el => el.classList.remove('selected'));
            s.classList.add('selected');
        };
        container.appendChild(s);
    });
}

function draw() {
    background(5, 8, 18);

    // 1. Gravity Logic: a = G * M / r^2
    for (let i = 0; i < bodies.length; i++) {
        for (let j = 0; j < bodies.length; j++) {
            if (i !== j) bodies[i].attract(bodies[j]);
        }
    }

    // 2. Update & Show Loop
    for (let i = bodies.length - 1; i >= 0; i--) {
        bodies[i].update();
        bodies[i].show();

        for (let j = bodies.length - 1; j >= 0; j--) {
            if (i === j) continue;
            let d = p5.Vector.dist(bodies[i].pos, bodies[j].pos);
            if (d < bodies[i].r + bodies[j].r) {
                // Static Absorption
                if (bodies[i].isStatic && !bodies[j].isStatic) {
                    bodies.splice(j, 1);
                    if (j < i) i--;
                } 
                // Refined Inelastic Collision
                else if (collisionsEnabled && !bodies[i].isStatic && !bodies[j].isStatic) {
                    bodies[i].resolveCollision(bodies[j]);
                }
            }
        }
    }

    // 3. Gravity-Aware Trajectory Projection
    if (mouseIsPressed && startMouse && currentMode === 'PLANET') {
        drawProjectedRoute();
    }
}

function drawProjectedRoute() {
    let pMass = parseFloat(document.getElementById('massSlider').value);
    let initialVel = p5.Vector.sub(startMouse, createVector(mouseX, mouseY)).mult(0.1);
    let gPos = startMouse.copy();
    let gVel = initialVel.copy();
    
    noFill();
    stroke(255, 180); 
    strokeWeight(2);
    beginShape();
    for (let i = 0; i < 350; i++) {
        vertex(gPos.x, gPos.y);
        for (let b of bodies) {
            if (b.mass === 0) continue;
            let f = p5.Vector.sub(b.pos, gPos);
            let dSq = constrain(f.magSq(), 500, 200000);
            let strength = (G * b.mass) / dSq; // Acceleration independent of ghost mass
            f.setMag(strength);
            gVel.add(f);
        }
        gPos.add(gVel);
        if (gPos.x < -200 || gPos.x > width+200 || gPos.y < -200 || gPos.y > height+200) break;
    }
    endShape();
    stroke(255, 40);
    line(startMouse.x, startMouse.y, mouseX, mouseY);
}

class Body {
    constructor(x, y, r, isStatic, vel, type, mass, col) {
        this.pos = createVector(x, y);
        this.r = r;
        this.isStatic = isStatic;
        this.vel = vel;
        this.type = type;
        this.mass = mass;
        this.col = color(col);
        this.path = [];
    }

    attract(other) {
        if (this.mass === 0) return;
        let f = p5.Vector.sub(this.pos, other.pos);
        let dSq = constrain(f.magSq(), 500, 200000);
        let strength = (G * this.mass) / dSq; // Calculate acceleration for target
        f.setMag(strength);
        other.applyForce(f);
    }

    applyForce(forceVec) {
        if (!this.isStatic) this.vel.add(forceVec);
    }

    // NEW: Inelastic Collision Logic (Less "Bouncy")
    resolveCollision(other) {
        let relPos = p5.Vector.sub(this.pos, other.pos);
        let d = relPos.mag();
        if (d === 0) return;

        // Correct overlap immediately to prevent jitter
        let overlap = (this.r + other.r) - d;
        let correction = relPos.copy().setMag(overlap / 2);
        this.pos.add(correction);
        other.pos.sub(correction);

        // Treat 0-mass as 10-mass for collision math purposes
        let m1 = this.mass <= 0 ? 10 : this.mass;
        let m2 = other.mass <= 0 ? 10 : other.mass;
        
        let relVel = p5.Vector.sub(this.vel, other.vel);
        let dot = relVel.dot(relPos) / (d * d);

        // Only collide if moving towards each other
        if (dot > 0) return;

        // RESTITUTION: 0.2 means 80% of energy is lost (Feels heavy, like stone/metal)
        let restitution = 0.2;
        let j = -(1 + restitution) * dot;
        j /= (1 / m1 + 1 / m2);

        let impulse = relPos.copy().setMag(j);
        this.vel.add(p5.Vector.div(impulse, m1));
        other.vel.sub(p5.Vector.div(impulse, m2));

        // Final damping to stop endless vibrating
        this.vel.mult(0.99);
        other.vel.mult(0.99);
    }

    update() {
        if (!this.isStatic) {
            this.pos.add(this.vel);
            this.path.push(this.pos.copy());
            if (this.path.length > 150) this.path.shift();
        }
    }

    show() {
        if (!this.isStatic && this.path.length > 1) {
            noFill();
            for (let i = 0; i < this.path.length - 1; i++) {
                let a = map(i, 0, this.path.length, 0, 180);
                let w = map(i, 0, this.path.length, 0.1, 2.5);
                stroke(this.col.levels[0], this.col.levels[1], this.col.levels[2], a);
                strokeWeight(w);
                line(this.path[i].x, this.path[i].y, this.path[i+1].x, this.path[i+1].y);
            }
        }
        if (this.type === "BH") { stroke(255); strokeWeight(2); } else { noStroke(); }
        fill(this.col);
        circle(this.pos.x, this.pos.y, this.r * 2);
    }
}

// Global UI Controls
function setMode(m) {
    currentMode = m;
    document.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
    document.getElementById('mode-' + m).classList.add('active');
}

function toggleCollision() {
    collisionsEnabled = !collisionsEnabled;
    document.getElementById('collisionBtn').innerText = "Collisions: " + (collisionsEnabled ? "ON" : "OFF");
}

function resetCanvas() { bodies = []; }

function loadSolarSystem() {
    resetCanvas();
    let cx = width/2, cy = height/2;
    bodies.push(new Body(cx, cy, 40, true, createVector(0,0), "SUN", 1500, "#FFC832"));
    bodies.push(new Body(cx+120, cy, 8, false, createVector(0, 3.8), "PLANET", 0, "#64C8FF")); // 0 mass still orbits!
    bodies.push(new Body(cx+200, cy, 12, false, createVector(0, 2.8), "PLANET", 80, "#FF6464"));
}

function mousePressed() {
    if (mouseX < 0) return;
    startMouse = createVector(mouseX, mouseY);
    let size = parseFloat(document.getElementById('sizeSlider').value);
    let mass = parseFloat(document.getElementById('massSlider').value);
    if (currentMode === 'SUN') bodies.push(new Body(mouseX, mouseY, size, true, createVector(0,0), "SUN", mass, selectedColor));
    if (currentMode === 'BH') bodies.push(new Body(mouseX, mouseY, size, true, createVector(0,0), "BH", mass, "#000000"));
}

function mouseReleased() {
    if (currentMode === 'PLANET' && startMouse) {
        let size = parseFloat(document.getElementById('sizeSlider').value);
        let mass = parseFloat(document.getElementById('massSlider').value);
        let vel = p5.Vector.sub(startMouse, createVector(mouseX, mouseY)).mult(0.1);
        bodies.push(new Body(startMouse.x, startMouse.y, size, false, vel, "PLANET", mass, selectedColor));
    }
    startMouse = null;
}

function windowResized() { resizeCanvas(windowWidth - 280, windowHeight); }
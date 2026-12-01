
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export class Game {
  constructor(container) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020510);
    this.scene.fog = new THREE.FogExp2(0x040a1c, 0.008);

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.1,
      250
    );

    this.baseCameraPosition = new THREE.Vector3(0, 0, 24);
    this.camera.position.copy(this.baseCameraPosition);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });

    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      1.15,
      0.7,
      0.15
    );

    this.composer.addPass(this.bloom);

    this.clock = new THREE.Clock();

    this.running = false;
    this.gameOver = false;
    this.disposed = false;

    this.score = 0;
    this.health = 100;
    this.kills = 0;
    this.wave = 1;

    this.elapsed = 0;
    this.spawnTimer = 0;
    this.fireTimer = 0;
    this.damageTimer = 0;
    this.shake = 0;

    this.keys = {};
    this.pointer = new THREE.Vector2();
    this.pointerActive = false;
    this.pointerDown = false;

    this.raycaster = new THREE.Raycaster();
    this.aimPlane = new THREE.Plane(
      new THREE.Vector3(0, 0, 1),
      0
    );
    this.aimPoint = new THREE.Vector3();

    this.player = null;
    this.stars = null;
    this.planet = null;
    this.nebula = null;

    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.decorations = [];

    this.createLights();
    this.createBackground();
    this.createPlanet();
    this.createPlayer();

    this.bindEvents();
    this.updateHUD();

    this.animate();
  }

  // ==========================================
  // LIGHTING
  // ==========================================

  createLights() {
    this.scene.add(
      new THREE.AmbientLight(0x7799cc, 1.2)
    );

    const mainLight = new THREE.DirectionalLight(
      0x8ddcff,
      2.5
    );

    mainLight.position.set(-5, 8, 15);
    this.scene.add(mainLight);

    const blueLight = new THREE.PointLight(
      0x007bff,
      45,
      45
    );

    blueLight.position.set(-10, 3, 5);
    this.scene.add(blueLight);

    const purpleLight = new THREE.PointLight(
      0x712bff,
      35,
      40
    );

    purpleLight.position.set(10, -5, 2);
    this.scene.add(purpleLight);
  }

  // ==========================================
  // SPACE ENVIRONMENT
  // ==========================================

  createBackground() {
    const starCount = 4500;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 2] = -Math.random() * 65;

      const brightness = 0.65 + Math.random() * 0.35;

      colors[i * 3] = brightness * 0.7;
      colors[i * 3 + 1] = brightness * 0.85;
      colors[i * 3 + 2] = brightness;
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(colors, 3)
    );

    const material = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true
    });

    this.stars = new THREE.Points(geometry, material);
    this.scene.add(this.stars);

    // Procedural nebula

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(
      256, 256, 10,
      256, 256, 250
    );

    gradient.addColorStop(0, 'rgba(20,65,160,0.40)');
    gradient.addColorStop(0.35, 'rgba(70,20,150,0.23)');
    gradient.addColorStop(0.7, 'rgba(10,40,100,0.10)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    // Additional cloud formations

    for (let i = 0; i < 35; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const radius = 20 + Math.random() * 90;

      const cloud = ctx.createRadialGradient(
        x, y, 0,
        x, y, radius
      );

      cloud.addColorStop(0, 'rgba(30,90,220,0.10)');
      cloud.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = cloud;
      ctx.fillRect(
        x - radius,
        y - radius,
        radius * 2,
        radius * 2
      );
    }

    const texture = new THREE.CanvasTexture(canvas);

    const nebula = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.9
      })
    );

    nebula.position.z = -35;
    this.scene.add(nebula);
    this.nebula = nebula;

    // Distant asteroids

    for (let i = 0; i < 35; i++) {
      const asteroid = new THREE.Mesh(
        new THREE.IcosahedronGeometry(
          Math.random() * 0.7 + 0.2,
          1
        ),
        new THREE.MeshStandardMaterial({
          color: 0x263e65,
          metalness: 0.8,
          roughness: 0.65,
          emissive: 0x07142d,
          emissiveIntensity: 0.5
        })
      );

      asteroid.position.set(
        (Math.random() - 0.5) * 50,
        (Math.random() - 0.5) * 50,
        -Math.random() * 20 - 5
      );

      asteroid.rotation.set(
        Math.random() * 3,
        Math.random() * 3,
        Math.random() * 3
      );

      asteroid.scale.set(
        1 + Math.random(),
        0.5 + Math.random(),
        0.7 + Math.random()
      );

      this.scene.add(asteroid);
      this.decorations.push(asteroid);
    }
  }

  // ==========================================
  // PLANET
  // ==========================================

  createPlanet() {
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(5, 64, 64),
      new THREE.MeshStandardMaterial({
        color: 0x152c61,
        roughness: 0.9,
        metalness: 0.1,
        emissive: 0x101b5a,
        emissiveIntensity: 0.5
      })
    );

    planet.position.set(13, 9, -18);

    this.scene.add(planet);
    this.planet = planet;

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 64, 64),
      new THREE.MeshBasicMaterial({
        color: 0x167bff,
        transparent: true,
        opacity: 0.09,
        side: THREE.BackSide
      })
    );

    planet.add(atmosphere);
  }

  // ==========================================
  // SHIP MODELS
  // ==========================================

  createShip(color, enemy = false) {
    const group = new THREE.Group();

    const shape = new THREE.Shape();

    shape.moveTo(0, 1.45);
    shape.lineTo(0.3, 0.55);
    shape.lineTo(1.45, -0.5);
    shape.lineTo(1.2, -0.85);
    shape.lineTo(0.35, -0.55);
    shape.lineTo(0.2, -1.05);
    shape.lineTo(0, -0.85);
    shape.lineTo(-0.2, -1.05);
    shape.lineTo(-0.35, -0.55);
    shape.lineTo(-1.2, -0.85);
    shape.lineTo(-1.45, -0.5);
    shape.lineTo(-0.3, 0.55);
    shape.closePath();

    const bodyGeometry = new THREE.ExtrudeGeometry(
      shape,
      {
        depth: 0.38,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.07,
        bevelThickness: 0.07
      }
    );

    bodyGeometry.center();

    const body = new THREE.Mesh(
      bodyGeometry,
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.85,
        roughness: 0.23,
        emissive: color,
        emissiveIntensity: 0.15
      })
    );

    group.add(body);

    // Cockpit

    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 24, 24),
      new THREE.MeshPhysicalMaterial({
        color: enemy ? 0xff3030 : 0x00dfff,
        metalness: 0.3,
        roughness: 0.08,
        transmission: 0.2,
        emissive: enemy ? 0x7d0000 : 0x006aff,
        emissiveIntensity: 1.5
      })
    );

    cockpit.scale.set(0.7, 1.3, 0.7);
    cockpit.position.set(0, 0.2, 0.28);
    group.add(cockpit);

    // Engine flame

    const engine = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 1.15, 16),
      new THREE.MeshBasicMaterial({
        color: enemy ? 0xff2800 : 0x00cfff
      })
    );

    engine.rotation.x = Math.PI;
    engine.position.set(0, -1.05, 0);
    group.add(engine);

    const engineLight = new THREE.PointLight(
      enemy ? 0xff2600 : 0x00bfff,
      enemy ? 2 : 5,
      6
    );

    engineLight.position.set(0, -1, 0.4);
    group.add(engineLight);

    // Wing energy strips

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.85, 0.08),
        new THREE.MeshBasicMaterial({
          color: enemy ? 0xff5555 : 0x00eaff
        })
      );

      strip.position.set(side * 0.85, -0.3, 0.25);
      group.add(strip);
    }

    if (enemy) {
      group.rotation.z = Math.PI;
    }

    group.userData.engine = engine;
    group.userData.enemy = enemy;

    return group;
  }

  createPlayer() {
    this.player = this.createShip(0x183e80);
    this.player.scale.setScalar(1.05);
    this.player.position.set(0, -7, 0);

    this.scene.add(this.player);
  }

  // ==========================================
  // INPUT
  // ==========================================

  bindEvents() {
    const canvas = this.renderer.domElement;

    this.onKeyDown = (event) => {
      this.keys[event.code] = true;

      if (
        event.code === 'Space' ||
        event.code.startsWith('Arrow')
      ) {
        event.preventDefault();
      }

      if (
        event.code.startsWith('Arrow') ||
        ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)
      ) {
        this.pointerActive = false;
      }
    };

    this.onKeyUp = (event) => {
      this.keys[event.code] = false;
    };

    this.onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();

      this.pointer.x =
        ((event.clientX - rect.left) / rect.width) * 2 - 1;

      this.pointer.y =
        -((event.clientY - rect.top) / rect.height) * 2 + 1;

      this.pointerActive = true;
    };

    this.onPointerDown = (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') {
        return;
      }

      this.pointerDown = true;
      canvas.setPointerCapture?.(event.pointerId);
    };

    this.onPointerUp = () => {
      this.pointerDown = false;
    };

    this.onResize = () => {
      this.camera.aspect =
        window.innerWidth / window.innerHeight;

      this.camera.updateProjectionMatrix();

      this.renderer.setSize(
        window.innerWidth,
        window.innerHeight
      );

      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2)
      );

      this.composer.setSize(
        window.innerWidth,
        window.innerHeight
      );

      this.bloom.setSize(
        window.innerWidth,
        window.innerHeight
      );
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);

    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  // ==========================================
  // START / RESTART
  // ==========================================

  start() {
    if (this.gameOver || this.disposed) return;

    this.running = true;
    this.clock.getDelta();
  }

  restart() {
    if (this.disposed) return;

    this.clearArray(this.enemies);
    this.clearArray(this.playerBullets);
    this.clearArray(this.enemyBullets);
    this.clearArray(this.particles);

    this.score = 0;
    this.health = 100;
    this.kills = 0;
    this.wave = 1;

    this.elapsed = 0;
    this.spawnTimer = 0;
    this.fireTimer = 0;
    this.damageTimer = 0;
    this.shake = 0;

    this.keys = {};
    this.pointerDown = false;

    this.player.position.set(0, -7, 0);
    this.player.rotation.set(0, 0, 0);
    this.player.visible = true;

    this.camera.position.copy(this.baseCameraPosition);

    this.gameOver = false;
    this.running = true;

    this.updateHUD();
    this.clock.getDelta();
  }

  clearArray(array) {
    for (const item of array) {
      // Particles are wrappers containing a mesh.
      const object = item.mesh || item;

      this.scene.remove(object);
      this.disposeObject(object);
    }

    array.length = 0;
  }

  disposeObject(object) {
    if (!object || !object.traverse) return;

    object.traverse((child) => {
      if (child.geometry) {
        child.geometry.dispose();
      }

      if (child.material) {
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        for (const material of materials) {
          material.dispose();
        }
      }
    });
  }

  // ==========================================
  // PLAYER MOVEMENT
  // ==========================================

  updatePlayer(dt) {
    if (!this.player) return;

    const boosting =
      this.keys.ShiftLeft || this.keys.ShiftRight;

    const speed = boosting ? 14 : 9;

    let x = 0;
    let y = 0;

    if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
    if (this.keys.KeyW || this.keys.ArrowUp) y += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) y -= 1;

    if (x !== 0 || y !== 0) {
      this.pointerActive = false;
    }

    if (this.pointerActive) {
      this.raycaster.setFromCamera(
        this.pointer,
        this.camera
      );

      if (
        this.raycaster.ray.intersectPlane(
          this.aimPlane,
          this.aimPoint
        )
      ) {
        this.player.position.x +=
          (this.aimPoint.x - this.player.position.x) *
          Math.min(1, dt * 8);

        this.player.position.y +=
          (this.aimPoint.y - this.player.position.y) *
          Math.min(1, dt * 8);
      }
    } else {
      this.player.position.x += x * speed * dt;
      this.player.position.y += y * speed * dt;
    }

    const halfWidth = Math.min(
      10,
      9 * this.camera.aspect
    );

    this.player.position.x = THREE.MathUtils.clamp(
      this.player.position.x,
      -halfWidth,
      halfWidth
    );

    this.player.position.y = THREE.MathUtils.clamp(
      this.player.position.y,
      -9,
      8
    );

    // Banking animation

    this.player.rotation.z +=
      (-x * 0.35 - this.player.rotation.z) *
      Math.min(1, dt * 7);

    // Engine animation

    this.player.userData.engine.scale.y =
      0.8 + Math.sin(this.elapsed * 25) * 0.25;

    // Shooting

    const firing =
      this.keys.Space ||
      this.keys.KeyJ ||
      this.pointerDown;

    if (firing) {
      this.fireTimer -= dt;

      if (this.fireTimer <= 0) {
        this.shoot();
        this.fireTimer = 0.16;
      }
    } else {
      this.fireTimer = 0;
    }
  }

  // ==========================================
  // PLAYER WEAPONS
  // ==========================================

  shoot() {
    const positions = [-0.48, 0.48];

    for (const offset of positions) {
      const bullet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.09, 0.95, 12),
        new THREE.MeshBasicMaterial({
          color: 0x00eeff
        })
      );

      bullet.position.copy(this.player.position);
      bullet.position.x += offset;
      bullet.position.y += 1.35;
      bullet.position.z += 0.2;

      bullet.userData.velocity = 30;

      this.scene.add(bullet);
      this.playerBullets.push(bullet);
    }

    this.createFlash(
      this.player.position.x,
      this.player.position.y + 1.3,
      0.35,
      0x00dfff
    );
  }

  // ==========================================
  // ENEMIES
  // ==========================================

  spawnEnemy() {
    const heavy = Math.random() < 0.2;

    const enemy = this.createShip(
      heavy ? 0x8c153b : 0x9e2635,
      true
    );

    enemy.scale.setScalar(heavy ? 1.15 : 0.8);

    const halfWidth = Math.min(
      9,
      8 * this.camera.aspect
    );

    enemy.position.set(
      (Math.random() - 0.5) * halfWidth * 1.7,
      11,
      0
    );

    enemy.userData.health = heavy ? 5 : 2;
    enemy.userData.speed = heavy ? 2.1 : 3.4;
    enemy.userData.heavy = heavy;
    enemy.userData.shootTimer = 1.2 + Math.random() * 2;
    enemy.userData.time = Math.random() * 10;
    enemy.userData.originX = enemy.position.x;

    this.scene.add(enemy);
    this.enemies.push(enemy);
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];

      enemy.userData.time += dt;

      enemy.position.y -=
        enemy.userData.speed * dt;

      enemy.position.x =
        enemy.userData.originX +
        Math.sin(enemy.userData.time * 2) * 1.2;

      enemy.rotation.z =
        Math.sin(enemy.userData.time * 2) * 0.12;

      enemy.userData.shootTimer -= dt;

      if (enemy.userData.shootTimer <= 0) {
        this.enemyShoot(enemy);

        enemy.userData.shootTimer =
          2 + Math.random() * 2;
      }

      if (enemy.position.y < -11) {
        this.removeEnemy(i);
        continue;
      }

      if (
        this.distance2D(
          enemy.position,
          this.player.position
        ) < 1.65
      ) {
        this.damagePlayer(20);

        this.explode(
          enemy.position,
          0xff4b37,
          18
        );

        this.removeEnemy(i);
      }
    }
  }

  enemyShoot(enemy) {
    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff334f
      })
    );

    bullet.position.copy(enemy.position);

    const direction = new THREE.Vector3()
      .subVectors(this.player.position, enemy.position)
      .normalize();

    bullet.userData.velocity = direction.multiplyScalar(7);

    this.scene.add(bullet);
    this.enemyBullets.push(bullet);
  }

  removeEnemy(index) {
    const enemy = this.enemies[index];

    this.scene.remove(enemy);
    this.disposeObject(enemy);

    this.enemies.splice(index, 1);
  }

  // ==========================================
  // PROJECTILES
  // ==========================================

  updateBullets(dt) {
    // Player bullets

    for (
      let i = this.playerBullets.length - 1;
      i >= 0;
      i--
    ) {
      const bullet = this.playerBullets[i];

      bullet.position.y +=
        bullet.userData.velocity * dt;

      let hit = false;

      for (
        let j = this.enemies.length - 1;
        j >= 0;
        j--
      ) {
        const enemy = this.enemies[j];

        if (
          this.distance2D(
            bullet.position,
            enemy.position
          ) < 1.1
        ) {
          enemy.userData.health--;

          this.createFlash(
            bullet.position.x,
            bullet.position.y,
            0.4,
            0x00eaff
          );

          this.scene.remove(bullet);
          this.disposeObject(bullet);
          this.playerBullets.splice(i, 1);

          hit = true;

          if (enemy.userData.health <= 0) {
            this.score += enemy.userData.heavy ? 300 : 100;
            this.kills++;

            this.explode(
              enemy.position,
              0xff442d,
              enemy.userData.heavy ? 40 : 22
            );

            this.removeEnemy(j);
            this.updateHUD();
          }

          break;
        }
      }

      if (!hit && bullet.position.y > 12) {
        this.scene.remove(bullet);
        this.disposeObject(bullet);
        this.playerBullets.splice(i, 1);
      }
    }

    // Enemy bullets

    for (
      let i = this.enemyBullets.length - 1;
      i >= 0;
      i--
    ) {
      const bullet = this.enemyBullets[i];

      bullet.position.addScaledVector(
        bullet.userData.velocity,
        dt
      );

      if (
        this.distance2D(
          bullet.position,
          this.player.position
        ) < 1.0
      ) {
        this.damagePlayer(10);

        this.scene.remove(bullet);
        this.disposeObject(bullet);
        this.enemyBullets.splice(i, 1);

        continue;
      }

      if (
        bullet.position.y < -12 ||
        Math.abs(bullet.position.x) > 20
      ) {
        this.scene.remove(bullet);
        this.disposeObject(bullet);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  // ==========================================
  // COLLISION
  // ==========================================

  distance2D(a, b) {
    return Math.hypot(
      a.x - b.x,
      a.y - b.y
    );
  }

  damagePlayer(amount) {
    if (this.damageTimer > 0 || this.gameOver) return;

    this.health = Math.max(0, this.health - amount);
    this.damageTimer = 0.5;
    this.shake = Math.max(this.shake, 0.4);

    this.explode(
      this.player.position,
      0x00bfff,
      8
    );

    this.updateHUD();

    if (this.health <= 0) {
      this.endGame();
    }
  }

  // ==========================================
  // EXPLOSIONS AND PARTICLES
  // ==========================================

  createFlash(x, y, size, color) {
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(size, 12, 12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.8
      })
    );

    flash.position.set(x, y, 0.5);
    this.scene.add(flash);

    this.particles.push({
      mesh: flash,
      life: 0.12,
      maxLife: 0.12,
      velocity: new THREE.Vector3()
    });
  }

  explode(position, color, count = 25) {
    for (let i = 0; i < count; i++) {
      const size = Math.random() * 0.12 + 0.04;

      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(size, 8, 8),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true
        })
      );

      particle.position.copy(position);

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 3
      );

      this.scene.add(particle);

      this.particles.push({
        mesh: particle,
        velocity,
        life: 0.6 + Math.random() * 0.8,
        maxLife: 1.4
      });
    }

    this.createFlash(
      position.x,
      position.y,
      0.8,
      color
    );
  }

  updateParticles(dt) {
    for (
      let i = this.particles.length - 1;
      i >= 0;
      i--
    ) {
      const particle = this.particles[i];

      particle.life -= dt;

      particle.mesh.position.addScaledVector(
        particle.velocity,
        dt
      );

      particle.velocity.multiplyScalar(
        Math.max(0, 1 - dt * 2)
      );

      const opacity = Math.max(
        0,
        particle.life / particle.maxLife
      );

      particle.mesh.material.opacity = opacity;

      particle.mesh.scale.setScalar(
        Math.max(0.01, opacity)
      );

      if (particle.life <= 0) {
        this.scene.remove(particle.mesh);
        this.disposeObject(particle.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // ==========================================
  // HUD
  // ==========================================

  updateHUD() {
    document.getElementById('score').textContent =
      String(this.score).padStart(6, '0');

    document.getElementById('kills').textContent =
      String(this.kills).padStart(3, '0');

    document.getElementById('wave').textContent =
      String(this.wave).padStart(2, '0');

    document.getElementById('health-text').textContent =
      `${this.health}%`;

    document.getElementById('health-fill').style.width =
      `${this.health}%`;

    document.getElementById('health-fill').style.background =
      this.health <= 30
        ? 'linear-gradient(90deg, #ff173f, #ff743b)'
        : 'linear-gradient(90deg, #008cff, #00f5ff)';
  }

  // ==========================================
  // GAME OVER
  // ==========================================

  endGame() {
    this.running = false;
    this.gameOver = true;

    document.getElementById('final-score').textContent =
      String(this.score).padStart(6, '0');

    document.getElementById('game-over').classList.remove('hidden');
  }

  // ==========================================
  // WORLD UPDATE
  // ==========================================

  updateWorld(dt) {
    this.elapsed += dt;

    this.stars.rotation.z += dt * 0.002;
    this.planet.rotation.y += dt * 0.04;
    this.nebula.rotation.z += dt * 0.003;

    for (const asteroid of this.decorations) {
      asteroid.rotation.x += dt * 0.08;
      asteroid.rotation.y += dt * 0.05;
    }

    const newWave = 1 + Math.floor(this.elapsed / 35);

    if (newWave !== this.wave) {
      this.wave = newWave;
      this.updateHUD();
    }
  }

  // ==========================================
  // MAIN UPDATE
  // ==========================================

  update(dt) {
    this.updateWorld(dt);

    // Damage blinking

    if (this.damageTimer > 0) {
      this.damageTimer -= dt;

      this.player.visible =
        Math.floor(this.damageTimer * 20) % 2 === 0;
    } else {
      this.player.visible = true;
    }

    this.updatePlayer(dt);

    // Camera shake decays smoothly

    this.shake = Math.max(0, this.shake - dt * 2.5);

    this.camera.position.copy(this.baseCameraPosition);

    if (this.shake > 0) {
      this.camera.position.x +=
        (Math.random() - 0.5) * this.shake;

      this.camera.position.y +=
        (Math.random() - 0.5) * this.shake;
    }

    // Enemy spawning

    this.spawnTimer -= dt;

    const spawnInterval = Math.max(
      0.45,
      1.8 - this.wave * 0.09
    );

    if (this.spawnTimer <= 0) {
      this.spawnEnemy();

      if (this.wave >= 3 && Math.random() < 0.3) {
        this.spawnEnemy();
      }

      this.spawnTimer = spawnInterval;
    }

    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updateParticles(dt);
  }

  // ==========================================
  // RENDER LOOP
  // ==========================================

  animate() {
    if (this.disposed) return;

    this.animationId = requestAnimationFrame(
      () => this.animate()
    );

    const dt = Math.min(this.clock.getDelta(), 0.04);

    if (this.running && !this.gameOver) {
      this.update(dt);
    }

    this.composer.render();
  }

  // ==========================================
  // CLEANUP
  // ==========================================

  dispose() {
    if (this.disposed) return;

    this.disposed = true;
    this.running = false;

    cancelAnimationFrame(this.animationId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.renderer.domElement.removeEventListener(
      'pointermove',
      this.onPointerMove
    );

    this.renderer.domElement.removeEventListener(
      'pointerdown',
      this.onPointerDown
    );

    this.clearArray(this.enemies);
    this.clearArray(this.playerBullets);
    this.clearArray(this.enemyBullets);
    this.clearArray(this.particles);

    this.disposeObject(this.scene);

    this.composer.dispose();
    this.renderer.dispose();

    this.renderer.domElement.remove();
  }
}

import * as THREE from 'three';

const courses = [
  { id: 'deportiva', title: 'Vuelta deportiva', stops: ['La Llosa · Pergola', 'La Torreta · Futbol', 'Piscines Municipals', 'Pàdel Montmeló'] },
  { id: 'sant-crist', title: 'Camino de Sant Crist', stops: ["Passeig de l'Estació", 'Quintana (Sud · Mur)', 'Plaça Rafael Casanova', 'Barri Sant Crist'] },
];

function formatTime(seconds) {
  const tenths = Math.floor(seconds * 10);
  return Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + tenths % 10;
}

export class FootTrials {
  constructor(scene, terrain, pois, showToast) {
    this.terrain = terrain;
    this.showToast = showToast;
    this.panel = document.querySelector('#trial-panel');
    this.status = document.querySelector('#trial-status');
    this.detail = document.querySelector('#trial-detail');
    this.select = document.querySelector('#trial-course');
    this.records = new Map();
    this.courses = courses.map(course => ({
      ...course,
      stops: course.stops.map(name => {
        const poi = pois.find(p => p.name === name);
        return { name, x: poi.spawnX, z: poi.spawnZ };
      }),
    }));
    for (const course of this.courses) {
      try {
        const best = Number(localStorage.getItem('montmelo.trial.v1.' + course.id));
        if (Number.isFinite(best) && best > 0) this.records.set(course.id, best);
      } catch { /* Records remain available for this session. */ }
      this.select.add(new Option(course.title, course.id));
    }
    this.select.onchange = () => this.updateRecord();
    this.updateRecord();
    this.marker = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: 0x55ffe0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.5, 6, 48), material);
    ring.rotation.x = -Math.PI / 2;
    this.pointer = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), material);
    this.marker.add(ring, this.pointer);
    this.marker.visible = false;
    scene.add(this.marker);
  }

  updateRecord() {
    const best = this.records.get(this.select.value);
    document.querySelector('#trial-record').textContent = best ? 'Mejor marca · ' + formatTime(best) : 'Sin marca';
  }

  start() {
    clearTimeout(this.resultTimer);
    this.course = this.courses.find(c => c.id === this.select.value);
    this.index = 0;
    this.elapsed = 0;
    this.placeMarker();
    this.panel.hidden = false;
    document.querySelector('#trial-cancel').hidden = false;
    this.update(0, { x: 8.5, z: 7 });
  }

  get target() { return this.course?.stops[this.index]; }

  placeMarker() {
    const { x, z, name } = this.target;
    this.marker.position.set(x, this.terrain.getHeightAt(x, z) + 0.35, z);
    this.marker.visible = true;
    this.status.textContent = (this.index + 1) + '/' + this.course.stops.length + ' · ' + name;
  }

  stop() {
    clearTimeout(this.resultTimer);
    this.course = null;
    this.marker.visible = false;
    this.panel.hidden = true;
    document.querySelector('#trial-cancel').hidden = true;
  }

  update(dt, position) {
    if (!this.course) return;
    this.elapsed += dt;
    const distance = Math.hypot(position.x - this.target.x, position.z - this.target.z);
    this.pointer.position.y = 4 + Math.sin(this.elapsed * 3) * 0.4;
    this.pointer.rotation.y = this.elapsed;
    const label = Math.ceil(distance) + ' m · ' + formatTime(this.elapsed);
    if (this.detail.textContent !== label) this.detail.textContent = label;
    if (distance > 6) return;
    this.index++;
    if (this.target) {
      this.showToast('Control superado');
      this.placeMarker();
      return;
    }
    const { id, title } = this.course;
    const best = this.records.get(id);
    const record = !best || this.elapsed < best;
    if (record) {
      this.records.set(id, this.elapsed);
      try { localStorage.setItem('montmelo.trial.v1.' + id, String(this.elapsed)); } catch {}
      this.updateRecord();
    }
    this.stop();
    this.panel.hidden = false;
    this.status.textContent = title + ' · Meta';
    this.detail.textContent = formatTime(this.elapsed) + (record ? ' · Nueva mejor marca' : ' · Récord ' + formatTime(best));
    this.resultTimer = setTimeout(() => { this.panel.hidden = true; }, 12000);
  }
}

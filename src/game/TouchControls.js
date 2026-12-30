/** Independent pointers let the player walk, look and jump simultaneously. */
export class TouchControls {
  constructor(player, canvas) {
    this.player = player;
    this.root = document.getElementById('touch-controls');
    this.stick = document.getElementById('touch-stick');
    this.knob = document.getElementById('touch-stick-knob');
    this.run = document.getElementById('touch-run');
    this.enabled = false;
    this.pointers = new Map();

    this.bindPointer(this.stick, 'move');
    this.bindPointer(canvas, 'look');
    this.bindPointer(this.run, 'run');
    this.bindPointer(document.getElementById('touch-jump'), 'jump');
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('resize', () => this.reset());
    document.addEventListener('visibilitychange', () => this.reset());
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.reset();
    this.root.classList.toggle('hidden', !enabled);
  }

  reset() {
    this.pointers.clear();
    this.player.resetTouchInput();
    this.knob.style.transform = 'translate(0px, 0px)';
    this.run.classList.remove('active');
  }

  bindPointer(element, action) {
    element.addEventListener('pointerdown', (event) => {
      if (!this.enabled || event.pointerType === 'mouse') return;
      if ([...this.pointers.values()].some((p) => p.action === action)) return;
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, { action, x: event.clientX, y: event.clientY });
      if (action === 'move') this.move(event);
      if (action === 'jump') this.player.jump();
      if (action === 'run') {
        this.player.touchInput.sprint = true;
        this.run.classList.add('active');
      }
    });
    element.addEventListener('pointermove', (event) => {
      const pointer = this.pointers.get(event.pointerId);
      if (!pointer) return;
      event.preventDefault();
      if (action === 'move') this.move(event);
      if (action === 'look') this.player.look(event.clientX - pointer.x, event.clientY - pointer.y);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    const release = (event) => {
      if (!this.pointers.delete(event.pointerId)) return;
      if (action === 'move') {
        this.player.touchInput.forward = 0;
        this.player.touchInput.right = 0;
        this.knob.style.transform = 'translate(0px, 0px)';
      }
      if (action === 'run') {
        this.player.touchInput.sprint = false;
        this.run.classList.remove('active');
      }
    };
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('lostpointercapture', release);
  }

  move(event) {
    const rect = this.stick.getBoundingClientRect();
    const radius = rect.width * 0.32;
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    this.knob.style.transform = `translate(${x}px, ${y}px)`;
    const strength = Math.max(0, (Math.min(1, length / radius) - 0.12) / 0.88);
    this.player.touchInput.right = length ? (dx / length) * strength : 0;
    this.player.touchInput.forward = length ? (-dy / length) * strength : 0;
  }
}

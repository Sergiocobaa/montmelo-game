import * as THREE from 'three';

const TIME_PRESETS = [
  {
    id: 'noon',
    label: '☀ Mediodía',
    skyTop: 0x3b82c4,
    skyHorizon: 0xbde0fe,
    fogColor: 0xcbe3f6,
    sunColor: 0xfff8eb,
    sunIntensity: 2.35,
    hemiSky: 0xdbeeff,
    hemiGround: 0x7c7465,
    hemiIntensity: 0.95,
    sunPos: [160, 260, 120],
    nightGlow: 0.0,
    exposure: 1.05,
  },
  {
    id: 'sunset',
    label: '🌇 Atardecer',
    skyTop: 0x3b4278,
    skyHorizon: 0xf4976c,
    fogColor: 0xe6a17c,
    sunColor: 0xff9b54,
    sunIntensity: 2.1,
    hemiSky: 0xffcba4,
    hemiGround: 0x4b3f4e,
    hemiIntensity: 0.72,
    sunPos: [-240, 75, 110],
    nightGlow: 0.55,
    exposure: 1.0,
  },
  {
    id: 'night',
    label: '🌙 Noche',
    skyTop: 0x070d1a,
    skyHorizon: 0x16243d,
    fogColor: 0x111c30,
    sunColor: 0x7da4db,
    sunIntensity: 0.55,
    hemiSky: 0x2b3f66,
    hemiGround: 0x141822,
    hemiIntensity: 0.55,
    sunPos: [-120, 200, -140],
    nightGlow: 1.0,
    exposure: 1.15,
  },
  {
    id: 'morning',
    label: '🌤 Mañana',
    skyTop: 0x5b9bd5,
    skyHorizon: 0xfde8cd,
    fogColor: 0xebe5da,
    sunColor: 0xffe9c7,
    sunIntensity: 2.0,
    hemiSky: 0xe6f2ff,
    hemiGround: 0x857b6c,
    hemiIntensity: 0.88,
    sunPos: [220, 130, -90],
    nightGlow: 0.05,
    exposure: 1.02,
  },
];

/**
 * Core Three.js rendering, sky dome, moving shadow frustum, and time-of-day manager.
 */
export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.mobile = window.matchMedia('(pointer: coarse)').matches;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.2,
      2800
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.mobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1.25 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.timePresetIndex = 0;
    this._setupSkyAndLights();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _setupSkyAndLights() {
    this.scene.fog = new THREE.FogExp2(0xcbe3f6, 0.00072);

    // Gradient sky dome
    const skyGeo = new THREE.SphereGeometry(2400, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3b82c4) },
        bottomColor: { value: new THREE.Color(0xbde0fe) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = pow(max(h, 0.0), 0.55);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // Hemisphere + directional sunlight with dynamic shadow frustum following the player
    this.hemiLight = new THREE.HemisphereLight(0xdbeeff, 0x7c7465, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8eb, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = this.mobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.height = this.mobile ? 1024 : 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 650;
    const d = 135;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.sunOffset = new THREE.Vector3(160, 260, 120);
  }

  applyTimePreset(index, worldBuilder) {
    this.timePresetIndex = ((index % TIME_PRESETS.length) + TIME_PRESETS.length) % TIME_PRESETS.length;
    const p = TIME_PRESETS[this.timePresetIndex];

    this.skyMat.uniforms.topColor.value.setHex(p.skyTop);
    this.skyMat.uniforms.bottomColor.value.setHex(p.skyHorizon);
    this.scene.fog.color.setHex(p.fogColor);
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.sunOffset.set(...p.sunPos);
    this.renderer.toneMappingExposure = p.exposure;

    if (worldBuilder) {
      worldBuilder.setNightGlow(p.nightGlow);
    }
    return p;
  }

  cycleTimeOfDay(worldBuilder) {
    return this.applyTimePreset(this.timePresetIndex + 1, worldBuilder);
  }

  setMapVisualMode(active) {
    if (active) {
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
      this.scene.fog.density = 0.00016;
    } else {
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.scene.fog.density = 0.00072;
    }
  }

  updateFocusCenter(x, z, y = 0) {
    this.skyDome.position.set(x, y, z);
    this.sunLight.position.set(x + this.sunOffset.x, y + this.sunOffset.y, z + this.sunOffset.z);
    this.sunLight.target.position.set(x, y, z);
    this.sunLight.target.updateMatrixWorld();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

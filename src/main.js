import { GameEngine } from './game/GameEngine.js';
import { CollisionSystem } from './game/CollisionSystem.js';
import { TerrainSystem } from './game/TerrainSystem.js';
import { WorldBuilder } from './game/WorldBuilder.js';
import { PlayerController } from './game/PlayerController.js';
import { VehicleSystem } from './game/VehicleSystem.js';
import { Minimap } from './game/Minimap.js';
import { Map3DController } from './game/Map3DController.js';
import { TouchControls } from './game/TouchControls.js';
import { campsaBuildingIds } from './game/landmarks/ErnestLluchPlazaBuilder.js';
import { FootTrials } from './game/FootTrials.js';

const touchDevice = window.matchMedia('(any-pointer: coarse)').matches;
document.documentElement.classList.toggle('touch-device', touchDevice);

const ui = {
  loadingScreen: document.getElementById('loading-screen'),
  loadingBar: document.getElementById('loading-bar'),
  loadingStatus: document.getElementById('loading-status'),
  menuOverlay: document.getElementById('menu-overlay'),
  hud: document.getElementById('hud'),
  crosshair: document.getElementById('crosshair'),
  map3dOverlay: document.getElementById('map3d-overlay'),
  map3dPins: document.getElementById('map3d-pins'),
  map3dCursorStreet: document.getElementById('map3d-cursor-street'),
  map3dCursorMeta: document.getElementById('map3d-cursor-meta'),
  map3dSearch: document.getElementById('map3d-search'),
  hudStreet: document.getElementById('hud-street'),
  hudDistrict: document.getElementById('hud-district'),
  hudCoords: document.getElementById('hud-coords'),
  hudAlt: document.getElementById('hud-alt'),
  hudSpeed: document.getElementById('hud-speed'),
  hudHeading: document.getElementById('hud-heading'),
  poiChips: document.getElementById('poi-chips'),
  poiDrawer: document.getElementById('poi-drawer'),
  btnTogglePois: document.getElementById('btn-toggle-pois'),
  btnClosePoiDrawer: document.getElementById('btn-close-poi-drawer'),
  fullmapPoiList: document.getElementById('fullmap-poi-list'),
  phase2Stats: document.getElementById('phase2-stats'),
  btnPlay: document.getElementById('btn-play'),
  btnOpenMapMenu: document.getElementById('btn-open-map-menu'),
  btnTime: document.getElementById('btn-time'),
  btnTimeLabel: document.getElementById('btn-time-label'),
  btnCam: document.getElementById('btn-cam'),
  btnCamLabel: document.getElementById('btn-cam-label'),
  btnRoadsP2: document.getElementById('btn-roads-p2'),
  btnMap: document.getElementById('btn-map'),
  btnHelp: document.getElementById('btn-help'),
  btnCloseMap: document.getElementById('btn-close-map'),
  btnMap3dView: document.getElementById('btn-map3d-view'),
  btnMap3dRoads: document.getElementById('btn-map3d-roads'),
  btnMap3dCenter: document.getElementById('btn-map3d-center'),
  btnMap3dZoomIn: document.getElementById('btn-map3d-zoom-in'),
  btnMap3dZoomOut: document.getElementById('btn-map3d-zoom-out'),
  minimapContainer: document.getElementById('minimap-container'),
  minimapCanvas: document.getElementById('minimap-canvas'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2400);
}

function setProgress(pct, text) {
  ui.loadingBar.style.width = `${Math.round(pct * 100)}%`;
  ui.loadingStatus.textContent = text;
}

function headingLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round(deg / 45) % 8;
  return `${dirs[idx]} ${String(Math.round(deg)).padStart(3, '0')}°`;
}

function cleanTimeLabel(rawLabel) {
  return rawLabel.replace(/^[^\p{L}]+/u, '').trim();
}

async function init() {
  try {
    setProgress(0.08, 'Descargando mapa 1:1 de Montmeló...');
    const res = await fetch('/data/montmelo-world.json');
    if (!res.ok) throw new Error(`No se pudo cargar montmelo-world.json (HTTP ${res.status})`);
    const worldData = await res.json();

    const canvas = document.getElementById('game-canvas');
    const engine = new GameEngine(canvas);

    setProgress(0.12, 'Indexando relieve topográfico y colisiones...');
    const terrain = new TerrainSystem(worldData.elevation);
    const collision = new CollisionSystem(
      worldData.buildings.filter(b => !campsaBuildingIds.has(b.id)),
      worldData.meta.bounds
    );
    const vehicles = new VehicleSystem(worldData, engine.scene, terrain, collision);

    const worldBuilder = new WorldBuilder(engine.scene, worldData, collision, terrain);
    await worldBuilder.build((p, msg) => setProgress(p, msg));

    const player = new PlayerController(engine.scene, engine.camera, canvas, collision, terrain, vehicles);
    player.interiorProvider = worldBuilder.monturiolStreet;
    const touchControls = new TouchControls(player, canvas);
    // Spawn on Carrer del Timbaler del Bruc right by BBVA facing the 18m black bench, large water mirror & l'Ajuntament
    player.teleport(8.5, 7.0, 0.96);
    vehicles.startTraffic(player.position);
    engine.applyTimePreset(0, worldBuilder);
    engine.updateFocusCenter(player.position.x, player.position.z, player.position.y);

    // Phase 2 info stats
    const edgesCount = worldData.roadGraph?.edgeCount || 0;
    ui.phase2Stats.textContent = `Red vial de Montmeló · ${edgesCount.toLocaleString('es-ES')} tramos.`;

    let gameStarted = false;
    let mapOpen = false;
    let menuOpen = true;

    const closePoiDrawer = () => ui.poiDrawer.classList.add('hidden');

    const carButton = document.getElementById('btn-drive');
    const syncCarControls = () => {
      carButton.textContent = vehicles.driving ? 'Bajar' : 'Coche';
      carButton.title = vehicles.driving ? 'Bajar del coche (F)' : 'Conducir desde la calle más cercana (F)';
      carButton.setAttribute('aria-pressed', String(vehicles.driving));
      document.getElementById('touch-run').textContent = vehicles.driving ? 'Freno' : 'Correr';
      document.getElementById('touch-jump').classList.toggle('hidden', vehicles.driving);
      ui.crosshair.classList.toggle('hidden', vehicles.driving || player.cameraMode !== 'first');
    };
    const toggleDriving = () => {
      if (menuOpen || mapOpen) return;
      if (trials.target) { showToast('Carrera a pie · Puedes abandonarla desde el menú'); return; }
      if (vehicles.driving) {
        if (!vehicles.leave(player)) {
          showToast(Math.abs(vehicles.speed) > 1.5 ? 'Frena antes de bajar' : 'Busca un sitio con espacio para bajar');
          return;
        }
        player.setEnabled(true);
      } else {
        if (!vehicles.enter(player)) { showToast('No hay espacio para el coche'); return; }
        player.setEnabled(false);
        showToast(touchDevice ? 'Joystick para conducir · Freno para parar' : 'W/S: acelerar y retroceder · A/D: girar · Espacio: frenar');
      }
      touchControls.reset();
      syncCarControls();
    };
    carButton.addEventListener('click', toggleDriving);

    const enterGame = () => {
      gameStarted = true;
      menuOpen = false;
      if (mapOpen) {
        mapOpen = false;
        map3d.close();
      }
      closePoiDrawer();
      ui.menuOverlay.classList.add('hidden');
      ui.hud.classList.remove('hidden');
      player.setEnabled(!vehicles.driving);
      touchControls.setEnabled(touchDevice);
    };

    const openMenu = () => {
      menuOpen = true;
      if (mapOpen) {
        mapOpen = false;
        map3d.close();
      }
      closePoiDrawer();
      ui.menuOverlay.classList.remove('hidden');
      ui.btnPlay.textContent = gameStarted ? 'Continuar explorando' : 'Entrar a Montmeló';
      player.setEnabled(false);
      touchControls.setEnabled(false);
    };

    const setMapOpen = (open) => {
      mapOpen = open;
      closePoiDrawer();
      if (open) {
        menuOpen = false;
        ui.menuOverlay.classList.add('hidden');
        ui.hud.classList.add('hidden');
        player.setEnabled(false);
        touchControls.setEnabled(false);
        map3d.open(player.position.x, player.position.z, player.getCompassDegrees());
      } else {
        map3d.close();
        if (gameStarted) {
          ui.hud.classList.remove('hidden');
          player.setEnabled(!vehicles.driving);
          touchControls.setEnabled(touchDevice);
        } else {
          openMenu();
        }
      }
    };

    const teleportTo = (x, z, label, yaw = null) => {
      trials.stop();
      vehicles.driving = false;
      vehicles.speed = 0;
      player.teleport(x, z, yaw);
      syncCarControls();
      engine.updateFocusCenter(player.position.x, player.position.z, player.position.y);
      enterGame();
      showToast(`Viaje rápido · ${label}`);
    };

    const minimap = new Minimap(worldData, ui.minimapCanvas);
    const map3d = new Map3DController(
      engine,
      terrain,
      vehicles,
      worldData,
      ui.map3dOverlay,
      ui.map3dPins,
      teleportTo
    );

    map3d.onCursorInfo = ({ street, sub, alt, dist }) => {
      ui.map3dCursorStreet.textContent = street || 'Montmeló';
      ui.map3dCursorMeta.textContent = `${sub || 'Montmeló'} · ${alt} m alt. · a ${dist} m de ti`;
    };

    // Enrich POIs with curated vantage points
    const pois = (worldData.pois || []).map((p) => {
      if (/plaça de la vila/i.test(p.name)) {
        return { ...p, spawnX: 8.5, spawnZ: 7.0, spawnYaw: 0.96 };
      }
      if (/estació/i.test(p.name)) {
        return { ...p, spawnX: -176.2, spawnZ: 193.2, spawnYaw: 1.32 };
      }
      if (/rafael casanova/i.test(p.name)) {
        return { ...p, spawnX: -443.5, spawnZ: 132.0, spawnYaw: 1.92 };
      }
      return p;
    });

    pois.splice(
      1,
      0,
      {
        name: 'CAP · Pl. Ernest Lluch',
        category: 'landmark',
        x: 241.0,
        z: -251.0,
        spawnX: 205.0,
        spawnZ: -222.0,
        spawnYaw: -0.89,
        desc: 'CAP Montmeló, parc infantil, Hotel + El Tapeo i gasolinera Campsa',
      },
      {
        name: 'Gasolinera Campsa',
        category: 'landmark',
        x: 172.0,
        z: -252.0,
        spawnX: 181.2,
        spawnZ: -217.8,
        spawnYaw: 0.53,
        desc: 'Campsa Express "millor preu" al costat de l\'Hotel Montmeló',
      },
      {
        name: 'Carrer de Vic · Dr. Ferran',
        category: 'landmark',
        x: 65,
        z: -81,
        spawnX: 62,
        spawnZ: -76,
        spawnYaw: -2.57,
        desc: 'Cruce de Pompeu Fabra y Doctor Ferran, hacia la Campsa',
      },
      {
        name: 'Institut · Bonpreu',
        category: 'landmark',
        x: -608.5,
        z: 103.3,
        spawnX: -611.0,
        spawnZ: 113.5,
        spawnYaw: -0.58,
        desc: '29 C/ Poeta Joan Maragall — Supermercat Bonpreu, pàrquing, pati i Institut Montmeló',
      },
      {
        name: 'Institut (Mil·lenari)',
        category: 'landmark',
        x: -584.0,
        z: 42.0,
        spawnX: -608.0,
        spawnZ: 34.0,
        spawnYaw: -2.25,
        desc: '22 Av. del Mil·lenari — façana principal de l\'Institut Montmeló',
      },
      {
        name: 'La Torreta · Futbol',
        category: 'landmark',
        x: 170.8,
        z: 211.8,
        spawnX: 145.0,
        spawnZ: 204.5,
        spawnYaw: -2.02,
        desc: '17 C/ Santiago Rusiñol — caseta octogonal, rampa i Camp de Futbol',
      },
      {
        name: 'Sala Polivalent · Camp',
        category: 'landmark',
        x: 279.0,
        z: 260.0,
        spawnX: 294.0,
        spawnZ: 296.0,
        spawnYaw: 0.42,
        desc: 'Vial de Ronda — mur d\'escullera, Sala Polivalent i amfiteatre',
      },
      {
        name: 'Plaça Gran',
        category: 'plaza',
        x: 68.0,
        z: 14.0,
        spawnX: 37.5,
        spawnZ: 8.5,
        spawnYaw: -2.05,
        desc: 'Rambla superior amb quiosco ONCE, pèrgola i plaça baixa',
      },
      {
        name: 'Plaça Gran (Baix)',
        category: 'plaza',
        x: 74.0,
        z: 22.0,
        spawnX: 70.5,
        spawnZ: 43.0,
        spawnYaw: -0.25,
        desc: 'Carrer Escultor Josep Llimona, escales, ping-pong i parc infantil',
      },
      {
        name: 'Dr. Ferran · Pl. Gran',
        category: 'plaza',
        x: 92.0,
        z: -16.0,
        spawnX: 105.5,
        spawnZ: -38.5,
        spawnYaw: 2.58,
        desc: 'Accés pla a nivell des del 5 Carrer Dr. Ferran cap a Plaça Gran',
      },
      {
        name: 'Passatge Monturiol nº 9',
        category: 'landmark',
        x: -591.4,
        z: 223.8,
        spawnX: -593.6,
        spawnZ: 212.6,
        spawnYaw: -2.94,
        desc: 'El Bloque Verde (nº 9) — façana verda, obra vista i portal 9',
      },
      {
        name: 'Monturiol (Sud · Pi)',
        category: 'plaza',
        x: -560.0,
        z: 271.0,
        spawnX: -558.2,
        spawnZ: 275.9,
        spawnYaw: 0.52,
        desc: 'Cantonada Carrer Sant Crist amb el gran pi pinyoner',
      },
      {
        name: 'Casa nº 17 (R. Casanova)',
        category: 'landmark',
        x: -502.1,
        z: 133.7,
        spawnX: -494.2,
        spawnZ: 136.0,
        spawnYaw: 1.29,
        desc: 'Plaça de Rafael Casanova nº 17 — casa detallada amb pati i arc verd',
      },
      {
        name: 'Plaça Rafael Casanova',
        category: 'plaza',
        x: -478.3,
        z: 145.7,
        spawnX: -443.5,
        spawnZ: 132.0,
        spawnYaw: 1.92,
        desc: 'Plaça semicircular amb escalons, monument i cases adossades',
      },
      {
        name: 'Carrer Montserrat',
        category: 'plaza',
        x: -502.0,
        z: 150.0,
        spawnX: -501.5,
        spawnZ: 149.5,
        spawnYaw: 1.96,
        desc: 'Carrer de Montserrat cap al Barri de Sant Crist',
      },
      {
        name: 'Barri Sant Crist',
        category: 'plaza',
        x: -608.0,
        z: 194.0,
        spawnX: -600.0,
        spawnZ: 190.5,
        spawnYaw: 1.96,
        desc: 'Passatge Monturiol, Carles Linde i Carrer Blas Infante',
      },
      {
        name: 'Plaça de la Quintana',
        category: 'plaza',
        x: -257.7,
        z: 98.2,
        spawnX: -265.5,
        spawnZ: 68.5,
        spawnYaw: -2.92,
        desc: 'Carpa blanca, palmeres, setos cònics, Can Quintana i xurreria',
      },
      {
        name: 'Quintana (Sud · Mur)',
        category: 'plaza',
        x: -222.0,
        z: 132.0,
        spawnX: -214.0,
        spawnZ: 129.0,
        spawnYaw: 0.92,
        desc: 'Mur de pedra rústica, escultura Corten i escales',
      },
      {
        name: 'Parc Corts Catalanes',
        category: 'plaza',
        x: -301.0,
        z: 49.0,
        spawnX: -304.0,
        spawnZ: 63.0,
        spawnYaw: 0.15,
        desc: 'Gran parc arbrat davant la Quintana amb camins curvos',
      },
      {
        name: 'Rambla Corts Catalanes',
        category: 'plaza',
        x: -248.0,
        z: 42.0,
        spawnX: -245.5,
        spawnZ: 40.5,
        spawnYaw: 2.02,
        desc: 'Passeig arbrat amb rambla vermellosa fins a Rafael Casanova',
      }
    );

    pois.splice(
      8,
      0,
      {
        name: 'Estació Jove · Biada',
        category: 'plaza',
        x: -104.3,
        z: 135.8,
        spawnX: -147.6,
        spawnZ: 141.1,
        spawnYaw: -1.16,
        desc: 'Baixada de Passeig de Miquel Biada al nivell de l\'Estació Jove',
      },
      {
        name: 'La Llosa · Pergola',
        category: 'plaza',
        x: 30.0,
        z: 98.0,
        spawnX: 9.0,
        spawnZ: 109.6,
        spawnYaw: -1.16,
        desc: 'Plaça de La Llosa amb pèrgola vermella-blava i Av. Pompeu Fabra',
      },
      {
        name: "Passeig de l'Estació",
        category: 'plaza',
        x: -172.0,
        z: 186.5,
        spawnX: -175.8,
        spawnZ: 189.2,
        spawnYaw: -1.16,
        desc: 'Rambla peatonal sobre el soterrament i Estació Vella',
      },
      {
        name: 'Estació (Oest · Navarra)',
        category: 'transport',
        x: -255.8,
        z: 251.5,
        spawnX: -255.8,
        spawnZ: 251.5,
        spawnYaw: -0.45,
        desc: 'Carrer Navarra, pèrgoles, BiciBox i lletres MONTMELÓ',
      }
    );

    // Feed POIs to 3D Map projected pins
    pois.splice(2, 0,
      { name: 'Piscines Municipals', category: 'landmark', x: 180.97, z: 362.07,
        spawnX: 164, spawnZ: 375, spawnYaw: -0.85,
        desc: 'Piscina gran, piscina de natació, zona infantil i jardins' },
      { name: 'Pàdel Montmeló', category: 'landmark', x: 189.94, z: 424.28,
        spawnX: 227, spawnZ: 405, spawnYaw: 2.8,
        desc: 'Cinc pistes blaves amb vidres, xarxes i il·luminació' }
    );
    map3d.setPois(pois);
    const trials = new FootTrials(engine.scene, terrain, pois, showToast);
    document.querySelector('#trial-start').addEventListener('click', () => {
      teleportTo(8.5, 7, 'Plaça de la Vila', 0.96);
      trials.start();
      showToast('¡Salida! Sigue la baliza turquesa');
    });
    document.querySelector('#trial-cancel').addEventListener('click', () => {
      trials.stop();
      enterGame();
      showToast('Carrera abandonada');
    });

    // Populate bottom-right collapsible Destinos drawer
    for (const poi of pois.slice(0, 14)) {
      const chip = document.createElement('button');
      chip.className = 'poi-chip';
      chip.textContent = poi.name;
      chip.addEventListener('click', () =>
        teleportTo(poi.spawnX ?? poi.x, poi.spawnZ ?? poi.z, poi.name, poi.spawnYaw ?? null)
      );
      ui.poiChips.appendChild(chip);
    }

    // Populate searchable 3D Map sidebar (hover smoothly flies 3D camera over landmark, click teleports!)
    const sidebarItems = [];
    for (const poi of pois) {
      const item = document.createElement('button');
      item.className = 'poi-list-item';
      item.innerHTML = `<strong>${poi.name}</strong><span>${poi.desc || 'Montmeló'}</span>`;
      item.addEventListener('mouseenter', () => {
        if (mapOpen) map3d.flyTo(poi.x, poi.z, 190);
      });
      item.addEventListener('click', () =>
        teleportTo(poi.spawnX ?? poi.x, poi.spawnZ ?? poi.z, poi.name, poi.spawnYaw ?? null)
      );
      ui.fullmapPoiList.appendChild(item);
      sidebarItems.push({ el: item, hay: `${poi.name} ${poi.desc || ''}`.toLowerCase() });
    }

    ui.map3dSearch.addEventListener('input', () => {
      const q = ui.map3dSearch.value.trim().toLowerCase();
      for (const it of sidebarItems) {
        it.el.classList.toggle('hidden', q.length > 0 && !it.hay.includes(q));
      }
    });

    // UI button handlers
    const toggleCamera = () => {
      const mode = player.toggleCameraMode();
      const shortLbl = mode === 'first' ? '1ª P' : '3ª P';
      const fullLbl = mode === 'first' ? '1ª Persona' : '3ª Persona';
      ui.btnCamLabel.textContent = shortLbl;
      ui.crosshair.classList.toggle('hidden', vehicles.driving || mode !== 'first');
      showToast(`Cámara · ${fullLbl}`);
    };

    const cycleTime = () => {
      const preset = engine.cycleTimeOfDay(worldBuilder);
      const clean = cleanTimeLabel(preset.label);
      ui.btnTimeLabel.textContent = clean;
      showToast(`Hora · ${clean}`);
    };

    const toggleRoadGraph = (forceState) => {
      const active = vehicles.toggleRoadGraphOverlay(forceState);
      minimap.setShowRoadGraph(active);
      ui.btnRoadsP2.classList.toggle('active', active);
      ui.btnMap3dRoads.classList.toggle('active', active);
      showToast(
        active
          ? 'Red vial activada (azul: doble sentido · naranja: sentido único)'
          : 'Red vial oculta'
      );
    };

    ui.btnPlay.addEventListener('click', enterGame);
    ui.btnOpenMapMenu.addEventListener('click', () => {
      gameStarted = true;
      setMapOpen(true);
    });
    ui.btnCam.addEventListener('click', toggleCamera);
    ui.btnTime.addEventListener('click', cycleTime);
    ui.btnRoadsP2.addEventListener('click', () => toggleRoadGraph());
    ui.btnMap3dRoads.addEventListener('click', () => toggleRoadGraph());
    ui.btnMap.addEventListener('click', () => setMapOpen(!mapOpen));
    ui.minimapContainer.addEventListener('click', () => setMapOpen(true));
    ui.btnCloseMap.addEventListener('click', () => setMapOpen(false));
    ui.btnHelp.addEventListener('click', openMenu);
    ui.btnTogglePois.addEventListener('click', () => ui.poiDrawer.classList.toggle('hidden'));
    ui.btnClosePoiDrawer.addEventListener('click', closePoiDrawer);

    ui.btnMap3dView.addEventListener('click', () => {
      const topDown = map3d.toggleTopDown();
      ui.btnMap3dView.textContent = topDown ? 'Vista 2D' : 'Vista 3D';
      ui.btnMap3dView.classList.toggle('active', topDown);
    });
    ui.btnMap3dCenter.addEventListener('click', () => map3d.centerOnPlayer());
    ui.btnMap3dZoomIn.addEventListener('click', () => map3d.zoomBy(0.72));
    ui.btnMap3dZoomOut.addEventListener('click', () => map3d.zoomBy(1.38));

    // Keyboard shortcuts (ignored while typing in map search)
    window.addEventListener('keydown', (e) => {
      if (document.activeElement === ui.map3dSearch) {
        if (e.code === 'Escape') ui.map3dSearch.blur();
        return;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        toggleDriving();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        if (!gameStarted && menuOpen) {
          gameStarted = true;
          setMapOpen(true);
        } else {
          setMapOpen(!mapOpen);
        }
      } else if (e.code === 'KeyV' && !menuOpen && !mapOpen) {
        toggleCamera();
      } else if (e.code === 'KeyT' && !menuOpen && !mapOpen) {
        cycleTime();
      } else if (e.code === 'Escape') {
        if (mapOpen) {
          setMapOpen(false);
        } else if (!ui.poiDrawer.classList.contains('hidden')) {
          closePoiDrawer();
        } else if (!menuOpen && !player.isPointerLocked) {
          openMenu();
        }
      }
    });

    // Expose debug handle for inspection / future Phase 2 extensions
    window.__MONTMELO__ = {
      engine,
      terrain,
      player,
      collision,
      vehicles,
      map3d,
      worldData,
      teleportTo,
      cycleTime,
      toggleCamera,
      toggleRoadGraph,
    };

    // Hide loading screen & show start menu (with live 3D Montmeló rendered behind!)
    ui.loadingScreen.classList.add('hidden');
    ui.menuOverlay.classList.remove('hidden');

    // Main loop
    let lastTime = performance.now();
    document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
    let hudTimer = 0;

    function animate(now) {
      requestAnimationFrame(animate);
      const elapsed = (now - lastTime) / 1000;
      const dt = Math.min(0.05, elapsed);
      lastTime = now;

      if (!mapOpen && !menuOpen) vehicles.updateTraffic(dt, player);
      worldBuilder.update(now * 0.001, player.position);

      if (mapOpen) {
        map3d.update(dt, player.position.x, player.position.z, player.getCompassDegrees());
      } else {
        if (vehicles.driving) {
          if (!menuOpen) vehicles.drive(dt, player);
        } else {
          player.update(dt);
        }
        engine.updateFocusCenter(player.position.x, player.position.z, player.position.y);
      }
      if (!menuOpen && !mapOpen && !document.hidden) trials.update(elapsed, player.position);
      engine.render();

      hudTimer += dt;
      if (!mapOpen && hudTimer >= 0.08) {
        hudTimer = 0;
        const px = player.position.x;
        const pz = player.position.z;
        const deg = player.getCompassDegrees();

        const loc = vehicles.getLocationInfo(px, pz);
        ui.hudStreet.textContent = loc.street;
        ui.hudDistrict.textContent = loc.sub;

        const east = Math.round(px);
        const north = Math.round(-pz);
        ui.hudCoords.textContent = `${east >= 0 ? east + 'm E' : -east + 'm O'} · ${north >= 0 ? north + 'm N' : -north + 'm S'}`;
        ui.hudAlt.textContent = `${Math.round(terrain.getAltitudeASL(px, pz))} m`;
        ui.hudSpeed.textContent = `${(player.currentSpeed * 3.6).toFixed(1)} km/h`;
        ui.hudHeading.textContent = headingLabel(deg);

        minimap.renderMinimap(px, pz, deg, trials.target);
      }
    }

    requestAnimationFrame(animate);
  } catch (err) {
    console.error(err);
    ui.loadingStatus.textContent = `Error al cargar Montmeló 3D: ${err.message}`;
  }
}

init();

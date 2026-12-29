# BAIRES: SIN LEY — Contexto Completo del Proyecto (Agent Handoff)

> **Última actualización:** v5.0 Producción  
> **Repositorio GitHub:** `https://github.com/lucainfodev/baires-sin-ley` (rama `main`)  
> **Tamaño actual del codebase:** ~22.500 líneas en 27 módulos ES6+ bajo `src/` + **35 pistas de audio reales** en `public/assets/audio/`.

---

## 1. Visión del Juego y Reglas Innegociables del Usuario

**BAIRES: SIN LEY** es un videojuego 3D de mundo abierto en tercera persona estilo **GTA III / PS2 (principios de los 2000)** ambientado en una versión noir y lluviosa de **Buenos Aires y el Río de la Plata (2001)**. Corre 100% en navegador con **Vite + Vanilla JavaScript (ES6 Modules) + Three.js**, usando generación procedural de geometrías, texturas dinámicas (`CanvasTexture`) y audio Web Audio API (salvo la portada de menú provista por el usuario en `public/assets/menu-bg.png`).

### Reglas y Preferencias Estrictas del Usuario (NO ROMPER)
1. **Nombre de la fuerza policial:** SIEMPRE usar **Fuerza Policial Federal (`FPF`)** — **NUNCA** escribir "Policía Federal Argentina" ni "PFA". (Comisaría: `COMISARÍA 1ª · FPF`, patrullero: `Patrullero FPF`, patente `FPF 911`).
2. **Sin manchas feas de aceite/agua brillantes en el piso:** El usuario rechazó expresamente los reflejos/charcos sintéticos brillantes en el pavimento. Las marcas de derrape (`skidmarks`) son caucho oscuro mate sin brillos.
3. **Sin conos falsos de luz en faros:** Los faros de vehículos solo usan lentes luminosos + `SpotLight`/`PointLight` real y pool sutil en asfalto (nunca conos geométricos transparentes).
4. **Mira solo al apuntar:** La retícula/mira central (`HUD.js`) **SOLO** se muestra mientras el jugador mantiene apretado **Click Derecho (ADS)**; nunca fija al caminar libremente.
5. **Jugador real 1:1 arriba de la moto:** Al subir a una moto, **NO** se reemplaza el personaje por un dummy genérico — el propio `Player.mesh` se monta directamente sobre `vehicle.bodyPivot`.
6. **Rendimiento 60 FPS obligatorio:** Reutilizar geometrías/materiales compartidos (como `CharacterMeshLib.js`), sin asignaciones en caliente dentro del game loop (`update()`), `deltaTime` acotado (`Math.min(dt, 0.05)`), `pixelRatio <= 2` y streaming de ciudad por chunks `5x5`.
7. **Idioma y tono:** Español rioplatense sobrio/noir (sin caricatura excesiva) en HUD, subtítulos, menú y diálogos.

---

## 2. Stack Técnico y Comandos

- **Runtime / Bundler:** Node.js + Vite `6.4.6` + Three.js (con `EffectComposer`, `RenderPass`, `UnrealBloomPass`).
- **Desarrollo local:** `npm run dev` (levanta en `http://localhost:5173/`).
- **Compilación producción:** `npm run build` (verificar SIEMPRE 0 errores antes de commitear).
- **Imagen de fondo del menú:** `public/assets/menu-bg.png` (originada en `elementos/` en la raíz).
- **Persistencia:** `localStorage` bajo la clave `baires_sin_ley_save_v1` (dinero, misión actual, outfit, propiedades compradas, armas desbloqueadas).

---

## 3. Arquitectura y Mapa Completo de Archivos (`src/`)

| Archivo | Líneas | Responsabilidad principal |
|---|---:|---|
| `src/main.js` | 973 | Entrypoint, loop principal con `deltaTime`, máquina de estados (`MENU`/`PLAYING`/`PAUSED`/`GAME_OVER`), guardado/carga, respawns (Hospital/Comisaría), wiring de todos los sistemas. |
| `src/style.css` | 1544 | Estilos HUD estilo noir/GTA, menú AAA asimétrico, pausa con pestañas (Mapa/Ajustes/Progreso/Controles), retícula táctica y banners. |
| `src/config/constants.js` | 90 | Constantes globales: `GAME_STATES`, `NITRO_CONFIG`, presets de calidad gráfica, modos de clima y horario. |
| `src/core/Engine.js` | 670 | Escena Three.js, Post-Processing Bloom, ciclo continuo Atardecer→Noche→Madrugada y clima dinámico, cámara 3ra persona con ADS suave (`60°→42°`), cambio de hombro (`Q`), aim-assist suave, pitch vertical completo (`-1.08` a `+0.96`), cámara de arresto y Subte. |
| `src/core/InputManager.js` | 122 | Teclado desacoplado (`isDown`, `wasPressed`), Pointer Lock, delta del mouse, click izquierdo/derecho, `preventDefault()` en teclas de juego. |
| `src/core/AudioManager.js` | 419 | Síntesis procedural Web Audio API: motor según velocidad/nitro, derrapes, bocinas, disparos, recarga, impactos, explosiones, sirenas, pickups, radio porteña (3 estaciones) y mute (`M`). |
| `src/world/TextureGenerator.js` | 718 | Generación cacheada de `CanvasTexture`: asfalto, veredas, fachadas porteñas, kioscos, bar-billares, compro oro, ventanas, contenedores, carteles. |
| `src/world/CityBuilder.js` | 1910 | Mapa navegable `10x10` (`752m x 752m`) con streaming en chunks `5x5`: Centro + Obelisco auténtico de 67.5m, San Telmo, Puerto/Dársena, Parque, Zona Residencial Belgrano, Campo Pampeano + Estancia La Pampa, Hospital Porteño (SAME), Comisaría 1ª (FPF), semáforos de 3 lentes y props rompibles (`updateBreakableProps`: faroles, semáforos, tachos, árboles, postes). |
| `src/world/CollisionSystem.js` | 247 | Colisiones AABB espaciales rápidas (`resolveCircle`, `resolveVehicle`, `raycastStatic`) contra edificios, monumentos y límites del mapa. |
| `src/world/SubwaySystem.js` | 748 | **Subte Línea B** funcional bajo tierra (aislado en `SUBWAY_OZ = 900`), 4 estaciones bajo Av. Corrientes, escaleras transitables desde la superficie y tren de 3 coches circulando constantemente con puertas corredizas. |
| `src/entities/CharacterMeshLib.js` | 608 | **Biblioteca compartida de anatomía humana esculpida (0% LEGO):** `LatheGeometry` male/female torsos, chaleco táctico contorneado, `head` con mandíbula esculpida y `heroHead` de alta resolución, rostros Bézier 256px + **rostro protagonista 512×512 (`HUMAN_FACES.hero`)**, extremidades ahusadas con rótulas redondeadas (`y = 0..-len`), peinados y zapatos. |
| `src/entities/Player.js` | 1737 | Protagonista articulado (campera de cuero, jeans, botas, 4 outfits), movimiento con inercia, sprint, agachado (`Ctrl`), esquive/rol (`C`), **salto realista en 3 fases** sin hundir pies, combate cuerpo a cuerpo (combo 3 golpes `V`/`0`), convergencia de apuntado a `aimPoint`, **montaje real 1:1 en motos**, animaciones de subir/bajar y **robo de autos/motos tirando al NPC**, eyección ragdoll en choques de moto y derribo en 3 etapas. |
| `src/entities/Vehicle.js` | 2431 | **10 tipos de vehículos argentinos** con velocidades diferenciadas, vidrios transparentes, interiores visibles, puertas batientes al ras, daño localizado de chapa/capot/parabrisas, incendio previo a explotar (3.4s) + chatarra negra sin ruedas con colisión, colisiones OBB SAT (`resolveVehiclePair`), sacudida direccional de suspensión (`applyCrashJolt`), física real de motos (inclinación 32°, wheelie, stoppie, caída deslizando con chispas y evento `moto_eject`). |
| `src/entities/NPC.js` | 1210 | Hasta 58 peatones con 4 arquetipos porteños + matones hostiles; caminan por veredas, cruzan por sendas peatonales respetando semáforos o cruzan por la calle, gestos individuales, esquive de autos (near-miss), hit-stagger por bala, **ragdoll balístico completo con rebote en asfalto/paredes** al ser atropellados, eyectados de moto o arrojados al ser robados (`throwFromCarjack`), y `revive()` para paramédicos. |
| `src/entities/PoliceAI.js` | 984 | **Fuerza Policial Federal (FPF)** con 1–5 estrellas, patrulleros con roles tácticos (interceptor/flanqueadores/bloqueador) y conducción imperfecta para poder escapar rompiendo LOS, oficiales a pie que bajan del patrullero, corren, disparan, sufren hit-stagger/ragdoll y hacen tackle + animación arrodillada de esposado. |
| `src/entities/EmergencyServices.js` | 704 | **SAME 107** (ambulancia + 2 paramédicos que acuden a NPCs caídos, hacen RCP arrodillados y los reviven o retiran) y **Bomberos 100** (autobomba + 2 bomberos que apagan incendios con agua 3D y vapor; además el jugador puede disparar el cañón de agua si maneja la autobomba). |
| `src/entities/RoadNavigator.js` | 251 | Navegación inteligente por grilla de calles con raycast de 5 rayos para evasión de obstáculos y maniobra de marcha atrás con chequeo de espacio libre (evita autos trabados contra edificios). |
| `src/entities/TrafficManager.js` | 362 | 28 vehículos de tráfico (sedán, taxi, SUV 4×4, moto, pickup, deportivo) + 3 Colectivos Línea 60; respetan semáforos, ceden paso a peatones, se destraban con `RoadNavigator` y liberan control al ser robados (`beingJacked`) o eyectados (`riderEjected`). |
| `src/gameplay/WeaponSystem.js` | 916 | Arsenal completo (`0` Puños, `1` Bersa 9mm, `2` FMK-3, `3` Escopeta 12/70, `4` FAL 7.62mm, `5` Molotovs con fuego persistente), headshots 2×, cargadores/recarga (`R`), **mira láser 3D en ADS**, combate cuerpo a cuerpo (`performMeleeAttack`) y **Drive-By desde autos y motos (`fireDriveBy`)**. |
| `src/gameplay/StreetLifeSystem.js` | 527 | Botín 3D en el piso (plata ARS, munición, botiquines), buffer circular de 96 marcas de derrape mate (`skidmarks`), 4 puestos callejeros de Choripán (`E` para comer/curar), 3 bandadas de palomas animadas que vuelan al asustarse y pasacalles porteños sobre las calles. |
| `src/gameplay/InteriorManager.js` | 1059 | Interiores 3D entrables aislados en `(900, 900)`: Kiosco 24hs, Armería El Fierro, Bar-Billares & Pizzería El Imperio, Refugio Taller El Ruso y Depto comprable en San Telmo (con renta, cambio de ropa, guardado y **robo a mano armada de la caja con `G`**). |
| `src/gameplay/MissionManager.js` | 548 | Máquina de estados de misiones, marcadores cilíndricos, objetivos multi-etapa y recompensas. |
| `src/gameplay/MissionsData.js` | 241 | 6 misiones encadenadas en español rioplatense (incluye fugas de FPF, allanamientos en barrio residencial y escape al Campo Pampeano). |
| `src/gameplay/WorldActivities.js` | 339 | Modo Taxista (`T`) con pasajeros y propinas + Taller El Ruso (reparación y tuning/nitro). |
| `src/gameplay/StreetGPS.js` | 75 | Ruta GPS siguiendo calles reales para el minimapa. |
| `src/ui/HUD.js` | 716 | HUD minimalista dirty-checked, minimapa 2D en tiempo real (superficie y Subte), estrellas FPF parpadeantes al evadir, barra de arresto, retícula ADS-only, indicador de vehículo/nitro y prompts contextuales. |
| `src/ui/Menu.js` | 727 | Portada cinematográfica con fondo `menu-bg.png`, pausa con mapa interactivo, ajustes gráficos/clima/hora, progreso, controles y pantallas de `BAJADO` / `EN CANA`. |

---

## 4. Invariantes Críticas y Trampas Técnicas (LEER ANTES DE EDITAR)

1. **Aislamiento de coordenadas para espacios cerrados:**
   - Interiores de comercios/propiedades viven en `ROOM_OX = 900, ROOM_OZ = 900` (`InteriorManager.js`).
   - El túnel y estaciones del Subte Línea B viven en `SUBWAY_OZ = 900` (`SubwaySystem.js`).
   - Al entrar a interiores o al Subte se desactiva la colisión de superficie y se oculta el láser ADS (`weapons.hideLaser()`).
2. **Alineación UV y esculpido en `CharacterMeshLib.js`:**
   - En `makeSculptedHeadGeo()` y `makeHeroHeadGeo()`, `geo.rotateY(-Math.PI / 2)` se aplica **ANTES** del bucle de esculpido de vértices para que tanto la textura facial (`u = 0.5`) como el mentón/puente nasal apunten nativamente a **`+Z` con `rotation.y = 0`**. No rotar la cabeza `-PI/2` en los consumidores.
   - `makeTaperedLimbGeo(...)` pivotea en la articulación superior (`y = 0`) y baja hasta `y = -len` con una rótula redondeada arriba; por eso las mallas `upperArm`, `forearm`, `thigh`, `calf` van en `y = 0` dentro de su grupo pivote (codo en `-0.27`, rodilla en `-0.41`).
3. **Montaje del jugador en moto:**
   - Al entrar a una moto, `vehicle.bodyPivot.add(player.mesh)` emparenta al jugador a la moto. **Cualquier salida, eyección o `reset()` DEBE llamar a `player._detachFromVehicleMesh()`** para devolver `player.mesh` a `this.scene`.
4. **Carjacking sincronizado:**
   - `vehicle.beingJacked = true` detiene inmediatamente el agente en `TrafficManager.js` y `PoliceAI.js` manteniendo visible `vehicle.driverMesh` hasta el frame exacto del tirón (`anim.yanked`), donde `vehicle.riderEjected = true` oculta el dummy y spawnea el `NPC` vivo arrojado al pavimento.
5. **Vehículos y vidrios exactos:**
   - Las lunetas/ventanillas inclinadas usan `buildExactQuadGeo` en `Vehicle.js` (no planos rotados por Euler que se invierten). Las puertas batientes se ocultan cuando `doorOpenAmount <= 0.02` para quedar perfectamente al ras.
6. **Flota de 12 vehículos con suspensión independiente (`Vehicle.js`):**
   - `sedan`, `taxi`, `compacto` (`Gol / 206`), `sport`, `suv`, `police` (`Patrullero FPF`), `pickup`, `camion` (`MB 1114 / Cargo`), `colectivo`, `moto` (`Moto Urbana 150cc`), `ambulance` (`SAME 107`), `firetruck` (`Autobomba Bomberos 100`).
   - Cada vehículo tiene suspensión independiente por rueda (`wheelSusp` + `getGroundHeight(x, z)`), neumáticos pinchables (`punctureTireAt`), y luces de sirena sin `PointLight`s dinámicos (pool fijo de 6 luces en `Engine.js` → cero freezes por recompilación de shaders).
7. **Suite de audio real (`AudioManager.js`, 35 archivos en `public/assets/audio/`):**
   - Música de portada (`menu-theme.mp3`), 3 radios porteñas reales (`radio_tango`, `radio_rock`, `radio_cumbia` con `preload="none"`), motores reales (ralentí/aceleración en autos, motos y pesados), sirenas FPF y SAME con atenuación 3D + filtro lowpass + Doppler, lluvia/tráfico/fuego ambiental, armas con recorte de tiro único + detección de onset, pasos, puertas, choques, dolor del jugador y UI hover/click.
8. **Campaña de 9 misiones + Actividades + Propiedades:**
   - 6 misiones noir + 3 carreras clandestinas con rivales IA (`PICADA EN LA 9 DE JULIO`, `MOTO-GP CLANDESTINO`, `GRAN PREMIO DE BAIRES`), todas rejugables desde Pausa → Progreso.
   - 4 modos de servicio con `T`: Taxista, Vigilante (FPF), Paramédico (SAME 107) y Bombero (Autobomba).
   - 3 propiedades comprables con renta pasiva (Depto San Telmo, Bar El Farolito San Telmo, Quinta Los Robles Belgrano) + munición de reserva finita comprable en Armería El Fierro.

---

## 5. Mapa de Controles Actuales

- **A pie:** `WASD` mover · `Shift` correr · `Espacio` saltar · `Ctrl` agacharse · `C` esquive/rol · `F` / `E` subir a vehículo / entrar a locales / Subte / comprar Choripán · `V` golpe rápido cuerpo a cuerpo (combo 3 golpes) · `0–5` cambiar arma (`0` Puños, `1` 9mm, `2` FMK-3, `3` Escopeta, `4` FAL, `5` Molotov) · `R` recargar · **Click Derecho** apuntar (ADS + mira láser) · `Q` cambiar hombro en ADS · **Click Izquierdo** disparar / pegar.
- **En vehículo:** `WASD` manejar · `Espacio` freno de mano / derrape · `Shift` Nitro · `F` / `E` bajar · `H` bocina (asusta peatones y palomas) · `R` cambiar radio porteña · `T` Modo Taxista (en Taxi) · **Click Izquierdo** Drive-By (en autos/motos) o Cañón de Agua (en Autobomba) · `G` / `U` en Taller El Ruso.
- **En comercios/propiedades:** `1–3` compras/acciones · `G` asaltar caja registradora (comercios) · `F` / `E` en la puerta para salir.
- **Sistema:** `ESC` pausa · `M` silenciar audio.

---

## 6. Historial de Versiones Recientes

- **v2.0 (`8e2e7b6`) → v2.5 (`71d2d41`):** Colectivo 60, Radio, Taller, Taxi, GPS, clima/horario dinámico, OBB SAT entre autos, streaming por zonas, interiores 3D, portada oficial, ADS, cargadores, agachado, policía a pie.
- **v3.0 (`d48cbdd`) → v3.3 (`92a53ab`):** Mapa ampliado (Belgrano + Campo Pampeano), vidrios transparentes, daño de chapa, motos, semáforos, Obelisco 67.5m, animaciones de subir/bajar, props rompibles, incendios previos + chatarra negra con colisión, Subte Línea B completo.
- **v3.4 (`bf8a55c`) → v3.6 (`b33438b`):** SAME 107 + Bomberos 100, Hospital y Comisaría 1ª con respawns, velocidades realistas, SUV 4×4, `RoadNavigator` con reversa inteligente.
- **v3.7 (`bb2efae`) + `9c93309`:** `CharacterMeshLib.js` (anatomía orgánica sin LEGO), salto en 3 fases sin hundir pies, rebranding completo a **Fuerza Policial Federal (FPF)**.
- **v3.8 (`0366afd`):** Ragdoll balístico en atropellos/tiros con rebote, hit-stagger direccional, gestos variados de NPCs, sacudida direccional de suspensión en choques y derribo en 3 etapas del jugador.
- **v3.9 (`04c0a24`):** Láser ADS + aim-assist suave + cambio de hombro `Q`, rostro heroico 512px esculpido, física real de motos (lean/wheelie/stoppie/laydown) y eyección ragdoll de motociclistas (jugador y NPCs).
- **v4.0 (`de15a36`) → v4.1 (`4bbc22c`) → `0f12e71`:** Carjacking y bike-jacking arrojando al NPC al piso, jugador real 1:1 montado sobre la moto, mira solo visible en ADS.
- **v4.2 (`d73db1c`):** Combo cuerpo a cuerpo (`0`/`V`), Drive-By en autos/motos, asalto a comercios (`G`), botín 3D en el piso, marcas de derrape mate (`skidmarks`), 4 puestos de Choripán (`E`), bandadas de palomas animadas y pasacalles porteños.

---

## 7. Posibles Próximos Pasos (Backlog Sugerido)

Si el usuario pide seguir expandiendo el juego, ideas de alto impacto compatibles con esta arquitectura:
1. **Minijuegos y actividades porteñas:** carreras callejeras clandestinas nocturnas (checkpoints con rivales IA), peleas callejeras / club de boxeo en San Telmo, o tráfico marítimo (lanchas/remolcadores) y barcos manejables en la Dársena del Puerto.
2. **Sistema de daño corporal / neumáticos pinchables:** disparar a las ruedas de un auto para desinflarlas y hacerlo derrapar descontrolado (muy GTA).
3. **Bandas rivales y territorios de barrio:** patrullas de bandas en Zona Sur / Puerto con guerras territoriales dinámicas.
4. **Audio real / efectos Foley mejorados:** capas de lluvia ambiental más rica, sirena modulada argentina auténtica, frenadas de colectivo y voces/alertas de radio FPF procedurales.
5. **Code-splitting en Vite (`manualChunks`):** separar `three` en un chunk dedicado para eliminar el warning de bundle > 500 kB y acelerar la carga inicial.

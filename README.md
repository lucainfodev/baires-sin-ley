# BAIRES: SIN LEY (Edición 2.0)

Videojuego 3D de mundo abierto en tercera persona estilo **GTA III**, ambientado en una versión noir porteña de **Buenos Aires / Río de la Plata (2001)**, desarrollado 100% en el navegador con **Three.js**, **Vanilla JavaScript (ES6+ Modules)**, **Vite** y **Web Audio API** procedural.

## Características v2.0
- **Ciudad viva porteña (608m × 608m, 100% instanciada para 60 FPS):** Av. 9 de Julio y Corrientes con el **Obelisco**, **Plaza Porteña**, **Taller El Ruso**, **Callejón del Sur**, **Puerto / Dársena Sur**, bocas de **SUBTE Línea B**, puestos de diarios verdes, paradas de colectivo, tachos, árboles de vereda y semáforos funcionales.
- **Vehículos argentinos procedurales manejables:** Sedán Clásico (Falcon / 504), Taxi Porteño, Deportivo Tuned, SUV 4x4, Patrullero FPF (Fuerza Policial Federal) con balizas, Camioneta F100, Moto Urbana 150cc, Ambulancia SAME 107, Autobomba Bomberos y **Colectivo Porteño (Línea 60)**.
- **Conducción y Taller El Ruso:** Nitro/Turbo con `Shift`, **Chapa y Pintura (`$500`, tecla `G`)** para reparar/repintar/borrar estrellas y **Tuning Motor + Blindaje (`$2.500`, tecla `U`)**.
- **Radio Porteña Procedural (`R`) y Bocina (`H`):** 3 emisoras sintetizadas en vivo (*Tango Noir 98.3*, *Rock Nacional 101.5*, *Ritmo 2001 104.9*) + silencio rápido con `M`.
- **Modo Taxista (`T` en un Taxi)**, **pickups de Salud/Chaleco** y **GPS real siguiendo calles** con distancia en metros en el HUD.
- **Ciclo dinámico Atardecer → Noche → Madrugada**, clima cambiante (*Seco / Llovizna / Niebla*) y **Menú de Pausa/Ajustes (`ESC` o `⚙`)** con selector en vivo de **Calidad Gráfica (Baja / Media / Alta)** y contador de FPS opcional.
- **4 misiones encadenadas en español rioplatense:** *La Encomienda*, *Chau Fierro*, *Ajuste en el Callejón* y *Fuga por la Dársena*.

## Instalación y ejecución local
```bash
npm install
npm run dev
```

Compilación para producción:
```bash
npm run build
```

## Controles
- `WASD` / Flechas: Caminar / Manejar
- `Mouse` / `Q`: Rotar cámara
- `Shift`: Correr a pie / **Nitro** en vehículo
- `Espacio`: Saltar / Freno de mano (derrape)
- `F` o `E`: Entrar / Salir de vehículos
- `R` / `H`: Cambiar **Radio Porteña** / Tocar bocina
- `T`: Iniciar / cancelar **Modo Taxista** (en un Taxi Porteño)
- `G` / `U`: **Chapa y Pintura ($500)** / **Tuning ($2.500)** en Taller El Ruso
- `Click izquierdo` / `1` `2`: Disparar / Cambiar entre Pistola 9mm y Subfusil FMK-3
- `ESC` / `M`: Menú de Pausa y Ajustes Gráficos / Silenciar audio

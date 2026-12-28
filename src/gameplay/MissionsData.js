import { LANDMARKS } from '../world/CityBuilder.js';

/**
 * 4 chained playable noir missions in sober Rioplatense Spanish.
 */
export const MISSIONS_DATA = [
  {
    id: 1,
    title: 'LA ENCOMIENDA',
    reward: 15000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    timeLimit: 95,
    deliveryPoint: { x: LANDMARKS.PUERTO_DARSENA.x, z: LANDMARKS.PUERTO_DARSENA.z },
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Che, escuchame bien. Hay un paquete caliente que tiene que llegar a la Dársena Sur antes del cambio de turno.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Agarrate el Taxi o el Sedán que dejé acá afuera y pisalo hasta el Puerto. No te duermas con el reloj.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Limpio, pibe. Acá tenés tus $15.000. Pasá de nuevo por el taller cuando quieras otro laburo.'
      }
    ]
  },
  {
    id: 2,
    title: 'CHAU FIERRO',
    reward: 30000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    carSpawn: { x: LANDMARKS.OBELISCO_SPORT_SPAWN.x, z: LANDMARKS.OBELISCO_SPORT_SPAWN.z, yaw: Math.PI / 2 },
    dropPoint: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 12 },
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Un financista dejó un Deportivo estacionado a metros del Obelisco. Lo quiero adentro de este galpón.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Ojo que tiene alarma satelital: apenas lo pongas en marcha te va a caer la Federal encima.'
      }
    ],
    dialogueStolen: [
      {
        speaker: 'RADIO POLICIAL:',
        text: 'Atención móviles, robo de vehículo en Avenida 9 de Julio y Corrientes. Intercepten al sospechoso.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Qué nave trajiste, hermano. Guardalo bajo llave. $30.000 limpios para tu bolsillo.'
      }
    ]
  },
  {
    id: 3,
    title: 'AJUSTE EN EL CALLEJÓN',
    reward: 50000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    alleyPoint: { x: LANDMARKS.CALLEJON_SUR.x, z: LANDMARKS.CALLEJON_SUR.z },
    thugSpawns: [
      { x: LANDMARKS.CALLEJON_SUR.x - 5.5, z: LANDMARKS.CALLEJON_SUR.z + 3 },
      { x: LANDMARKS.CALLEJON_SUR.x + 4.5, z: LANDMARKS.CALLEJON_SUR.z + 6 },
      { x: LANDMARKS.CALLEJON_SUR.x, z: LANDMARKS.CALLEJON_SUR.z - 5 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Tres matones de la banda del Sur me apretaron un contacto en el callejón de San Telmo.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Cargá la 9mm o el subfusil (teclas 1 y 2), bajate allá, liquidalos a los tres y salí entero.'
      }
    ],
    dialogueCleared: [
      {
        speaker: 'EL RUSO:',
        text: 'Eso era lo que había que hacer. Salí del callejón antes de que lleguen los patrulleros.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Impecable. $50.000 más. Nos queda un último golpe grande para irnos de Baires.'
      }
    ]
  },
  {
    id: 4,
    title: 'FUGA POR LA DÁRSENA',
    reward: 100000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    suitcases: [
      { x: -116, z: -116, label: 'Plaza Porteña' },
      { x: 10, z: 32, label: 'Av. 9 de Julio' },
      { x: 80, z: 152, label: 'Zona Sur' }
    ],
    escapePoint: { x: LANDMARKS.PUERTO_DARSENA.x, z: LANDMARKS.PUERTO_DARSENA.z },
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Se pudrió todo: allanaron la financiera y la Federal nos tiene marcados con 3 estrellas.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Juntá las 3 valijas con la guita repartidas por la ciudad y rajá a toda velocidad hasta la Dársena Sur.'
      }
    ],
    dialogueAllBags: [
      {
        speaker: 'EL RUSO:',
        text: '¡Tenés las tres valijas! Meté pata al Puerto, la lancha te espera en la Dársena Sur.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: '¡Lo lograste, loco! $100.000 en la bolsa. Baires ya es nuestra. Disfrutá la ciudad libre.'
      }
    ]
  }
];

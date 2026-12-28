import { LANDMARKS } from '../world/CityBuilder.js';

/**
 * 6 chained complex multi-stage noir missions in sober Rioplatense Spanish (v3.0),
 * spanning Microcentro, Puerto, San Telmo, Zona Residencial (Belgrano), and Campo (Estancia La Pampa).
 */
export const MISSIONS_DATA = [
  {
    id: 1,
    title: 'LA ENCOMIENDA',
    reward: 15000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    timeLimit: 110,
    deliveryPoint: { x: LANDMARKS.PUERTO_DARSENA.x, z: LANDMARKS.PUERTO_DARSENA.z },
    ambushGuards: [
      { x: LANDMARKS.PUERTO_DARSENA.x - 9, z: LANDMARKS.PUERTO_DARSENA.z + 6 },
      { x: LANDMARKS.PUERTO_DARSENA.x - 6, z: LANDMARKS.PUERTO_DARSENA.z - 8 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Che, escuchame bien. Hay un paquete caliente que tiene que llegar a la Dársena Sur antes del cambio de turno.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Agarrate el Taxi, el Sedán o la Moto de acá afuera y pisalo hasta el Puerto. Ojo que puede haber emboscada en el muelle.'
      }
    ],
    dialogueAmbush: [
      {
        speaker: 'MATÓN DEL PUERTO:',
        text: '¡Quieto ahí! Ese paquete ahora es de la banda del muelle. ¡Abran fuego!'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Limpio, pibe. Te sacaste a los piratas de encima. Acá tenés tus $15.000.'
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
        text: 'Un financista dejó un Deportivo Tuned a metros del Obelisco. Lo quiero entero adentro de este galpón.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Tiene alarma satelital: apenas lo muevas te cae la Federal. Perdelos por las calles antes de volver al taller.'
      }
    ],
    dialogueStolen: [
      {
        speaker: 'RADIO POLICIAL:',
        text: 'Atención móviles, robo de deportivo en Av. 9 de Julio y Corrientes. Intercepten al sospechoso.'
      }
    ],
    dialogueLostCops: [
      {
        speaker: 'EL RUSO:',
        text: '¡Bien ahí, los dejaste pagando! Ahora traé el Deportivo al Taller El Ruso sin levantar sospechas.'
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
    reinforcementSpawns: [
      { x: LANDMARKS.CALLEJON_SUR.x - 6, z: LANDMARKS.CALLEJON_SUR.z - 16 },
      { x: LANDMARKS.CALLEJON_SUR.x + 6, z: LANDMARKS.CALLEJON_SUR.z - 15 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Los matones de la banda del Sur me apretaron un contacto en el callejón de San Telmo.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Probá la Escopeta (3), el FAL 7.62 (4) o tirales una Molotov (5). Liquidalos a todos y salí entero.'
      }
    ],
    dialogueWave2: [
      {
        speaker: 'EL RUSO:',
        text: '¡Cuidado, pibe! Llegaron refuerzos por la entrada del callejón. ¡No dejes uno en pie!'
      }
    ],
    dialogueCleared: [
      {
        speaker: 'EL RUSO:',
        text: 'Eso era lo que había que hacer. Salí de San Telmo antes de que cierre la Federal.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Impecable. $50.000 más. Se vienen los trabajos pesados en Belgrano y el Campo.'
      }
    ]
  },
  {
    id: 4,
    title: 'FUGA POR LA DÁRSENA',
    reward: 85000,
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
        text: 'Allanaron la financiera y la Federal nos tiene marcados con 3 estrellas.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Juntá las 3 valijas con la guita repartidas por la ciudad y rajá a fondo hasta la Dársena Sur.'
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
        text: '¡Gran jugada! $85.000 en la bolsa. Ahora vamos por la banda de Belgrano.'
      }
    ]
  },
  {
    id: 5,
    title: 'CONTRABANDO EN BELGRANO',
    reward: 120000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    motoSpawn: { x: LANDMARKS.GARAGE.x + 11, z: LANDMARKS.GARAGE.z + 16, yaw: 0 },
    targetTruck: { x: LANDMARKS.RESIDENCIAL_BELGRANO.x, z: LANDMARKS.RESIDENCIAL_BELGRANO.z - 22, yaw: Math.PI / 2 },
    guards: [
      { x: LANDMARKS.RESIDENCIAL_BELGRANO.x - 6, z: LANDMARKS.RESIDENCIAL_BELGRANO.z - 18 },
      { x: LANDMARKS.RESIDENCIAL_BELGRANO.x + 6, z: LANDMARKS.RESIDENCIAL_BELGRANO.z - 18 },
      { x: LANDMARKS.RESIDENCIAL_BELGRANO.x - 4, z: LANDMARKS.RESIDENCIAL_BELGRANO.z - 26 },
      { x: LANDMARKS.RESIDENCIAL_BELGRANO.x + 5, z: LANDMARKS.RESIDENCIAL_BELGRANO.z - 26 }
    ],
    returnPoint: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 12 },
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Un cartel rival estacionó una camioneta cargada de contrabando en la zona residencial de Belgrano.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Te dejé una Moto 150cc afuera. Subí al norte, reventales la camioneta con el FAL (4) o Molotovs (5), bajá a los guardias y perdé a la cana.'
      }
    ],
    dialogueDestroyed: [
      {
        speaker: 'RADIO POLICIAL:',
        text: 'Explosión y tiroteo en Zona Residencial Belgrano. Móviles converjan al sector norte.'
      }
    ],
    dialogueCleared: [
      {
        speaker: 'EL RUSO:',
        text: '¡Trabajo sucio impecable! Perdiste a la Federal. Volvé al Taller El Ruso a cobrar.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: 'Tremendo golpe en Belgrano. $120.000 tuyos. Preparate porque el último laburo nos lleva al Campo.'
      }
    ]
  },
  {
    id: 6,
    title: 'ESCAPE A LA PAMPA',
    reward: 200000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    stashPoint: { x: LANDMARKS.PUERTO_DARSENA.x - 14, z: LANDMARKS.PUERTO_DARSENA.z },
    stashGuards: [
      { x: LANDMARKS.PUERTO_DARSENA.x - 18, z: LANDMARKS.PUERTO_DARSENA.z + 6 },
      { x: LANDMARKS.PUERTO_DARSENA.x - 10, z: LANDMARKS.PUERTO_DARSENA.z + 6 },
      { x: LANDMARKS.PUERTO_DARSENA.x - 18, z: LANDMARKS.PUERTO_DARSENA.z - 6 },
      { x: LANDMARKS.PUERTO_DARSENA.x - 10, z: LANDMARKS.PUERTO_DARSENA.z - 6 }
    ],
    estanciaPoint: { x: LANDMARKS.CAMPO_GALPON.x, z: LANDMARKS.CAMPO_GALPON.z + 12 },
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Es el golpe final, hermano. La caja fuerte del Puerto está llena antes del embarque.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Entrá a la Dársena Sur, bajá a la custodia, agarrá el botín y escapá hacia el oeste hasta la Estancia La Pampa en el campo.'
      }
    ],
    dialogueStashGrabbed: [
      {
        speaker: 'EL RUSO:',
        text: '¡Tenés el botín! Toda la Federal está detrás tuyo. Cruzá la ciudad al oeste, perdelos en las rutas del Campo y escondete en Estancia La Pampa.'
      }
    ],
    dialogueSafeRural: [
      {
        speaker: 'EL RUSO:',
        text: '¡Perdiste a la Federal en el campo! Entrá al patio de Estancia La Pampa para cerrar la fuga.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: '¡HISTÓRICO! $200.000 limpios y la ciudad a tus pies. Ya sos el dueño de Baires y La Pampa.'
      }
    ]
  }
];

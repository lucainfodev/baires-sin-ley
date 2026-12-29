import { LANDMARKS } from '../world/CityBuilder.js';

/**
 * 9 chained multi-stage noir & street-racing missions in sober Rioplatense Spanish,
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
        text: '¡HISTÓRICO! $200.000 limpios y la ciudad a tus pies. Ahora arrancan las picadas clandestinas por la guita grande.'
      }
    ]
  },
  {
    id: 7,
    type: 'race',
    title: 'PICADA EN LA 9 DE JULIO',
    reward: 65000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    timeLimit: 95,
    requireMoto: false,
    playerVehicle: { type: 'sport', x: LANDMARKS.GARAGE.x + 10, z: LANDMARKS.GARAGE.z + 18, yaw: Math.PI / 2, color: 0xe6a119, tuned: true },
    startLine: { x: 0, z: 152, yaw: Math.PI },
    rivals: [
      { type: 'sport', offsetX: -4.2, offsetZ: -6.0, color: 0xc8222d, speedFactor: 0.74 },
      { type: 'sport', offsetX: 4.2, offsetZ: -6.0, color: 0x1e6bd6, speedFactor: 0.69 }
    ],
    checkpoints: [
      { x: 0, z: 80 },
      { x: 80, z: 0 },
      { x: 0, z: -80 },
      { x: -80, z: -152 },
      { x: -152, z: -80 },
      { x: -152, z: 80 },
      { x: -80, z: 152 },
      { x: 0, z: 152 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Los pibes del Microcentro armaron una picada ilegal por la 9 de Julio. Te dejé un Deportivo Tuned afuera.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Andá hasta la largada en Av. 9 de Julio Sur y ganales a los 2 rivales pasando por todos los checkpoints.'
      }
    ],
    dialogueRaceGo: [
      {
        speaker: 'LARGADOR:',
        text: '¡LARGARON! Ocho checkpoints por el Centro y San Telmo. ¡Usá el Nitro (SHIFT) en las rectas!'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: '¡Los dejaste mirando el escape! $65.000 limpios de apuesta. Próxima parada: motos en el Puerto.'
      }
    ]
  },
  {
    id: 8,
    type: 'race',
    title: 'MOTO-GP CLANDESTINO',
    reward: 90000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    timeLimit: 115,
    requireMoto: true,
    playerVehicle: { type: 'moto', x: LANDMARKS.GARAGE.x + 11, z: LANDMARKS.GARAGE.z + 16, yaw: 0, color: 0xd92638, tuned: true },
    startLine: { x: -152, z: 152, yaw: Math.PI / 2 },
    rivals: [
      { type: 'moto', offsetX: 6.0, offsetZ: -3.2, color: 0x1e9e5a, speedFactor: 0.76 },
      { type: 'moto', offsetX: 6.0, offsetZ: 3.2, color: 0xf08c1a, speedFactor: 0.71 }
    ],
    checkpoints: [
      { x: -80, z: 152 },
      { x: 152, z: 152 },
      { x: 224, z: 80 },
      { x: 224, z: -80 },
      { x: 152, z: -224 },
      { x: 0, z: -296 },
      { x: -152, z: -296 },
      { x: -224, z: -152 },
      { x: -152, z: 80 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Esta noche se corre el Moto-GP clandestino: Boedo, Costanera del Puerto, Retiro y Belgrano a fondo.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Agarrá la Moto 150cc preparada acá afuera y presentate en la largada de Boedo Sur. Solo motos.'
      }
    ],
    dialogueRaceGo: [
      {
        speaker: 'LARGADOR:',
        text: '¡A FONDO! 9 checkpoints a pura curva. Cuidá los choques porque si volás de la moto perdés la punta.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: '¡Imparable en dos ruedas! $90.000 más. Te ganaste el pase a la Copa Sin Ley: ciudad y campo.'
      }
    ]
  },
  {
    id: 9,
    type: 'race',
    title: 'GRAN PREMIO DE BAIRES',
    reward: 250000,
    startMarker: { x: LANDMARKS.GARAGE.x, z: LANDMARKS.GARAGE.z + 14 },
    timeLimit: 150,
    requireMoto: false,
    policeAtCp: 5,
    playerVehicle: { type: 'sport', x: LANDMARKS.GARAGE.x + 10, z: LANDMARKS.GARAGE.z + 18, yaw: Math.PI / 2, color: 0x161c26, tuned: true },
    startLine: { x: 0, z: 152, yaw: Math.PI / 2 },
    rivals: [
      { type: 'sport', offsetX: 6.5, offsetZ: -4.0, color: 0xd92b2b, speedFactor: 0.78 },
      { type: 'sport', offsetX: 6.5, offsetZ: 4.0, color: 0x2673e6, speedFactor: 0.74 },
      { type: 'suv', offsetX: 13.0, offsetZ: 0, color: 0x2b3b30, speedFactor: 0.72 }
    ],
    checkpoints: [
      { x: 80, z: 152 },
      { x: 224, z: 80 },
      { x: 224, z: -152 },
      { x: 80, z: -296 },
      { x: -152, z: -368 },
      { x: -368, z: -296 },
      { x: -368, z: -80 },
      { x: -368, z: 152 },
      { x: -152, z: 152 },
      { x: 0, z: 80 }
    ],
    dialogueStart: [
      {
        speaker: 'EL RUSO:',
        text: 'Llegó la Copa Sin Ley: el Gran Premio ilegal que cruza Puerto, Belgrano, el Campo Pampeano y vuelve a la 9 de Julio.'
      },
      {
        speaker: 'EL RUSO:',
        text: 'Hay $250.000 para el ganador y 3 rivales pesados. Ojo que la FPF tiene pinchada la frecuencia y va a salir a cortar la carrera.'
      }
    ],
    dialogueRaceGo: [
      {
        speaker: 'LARGADOR:',
        text: '¡COPA SIN LEY EN MARCHA! 10 checkpoints por toda Buenos Aires y La Pampa. ¡El primero en la 9 de Julio se lleva todo!'
      }
    ],
    dialoguePoliceRaid: [
      {
        speaker: 'RADIO FPF:',
        text: 'Atención móviles FPF: carrera clandestina detectada rumbo a Belgrano y Ruta Oeste. Intercepten a los corredores.'
      }
    ],
    dialogueComplete: [
      {
        speaker: 'EL RUSO:',
        text: '¡CAMPEÓN DE LA COPA SIN LEY! $250.000 limpios. Ya sos leyenda absoluta en las calles de Buenos Aires.'
      }
    ]
  }
];

export const PROCESS_STAGES = Object.freeze([
  { id: 'descubrimiento', label: 'Descubrimiento', title: 'Entender el problema', detail: 'Requisitos, objetivos y usuarios.' },
  { id: 'diseno', label: 'Diseño', title: 'Definir la solución', detail: 'Prototipos, arquitectura y alcance.' },
  { id: 'construccion', label: 'Construcción', title: 'Convertir ideas en software', detail: 'Desarrollo iterativo y validación.' },
  { id: 'despliegue', label: 'Despliegue', title: 'Operar y evolucionar', detail: 'Despliegue y mantenimiento acordado.' },
].map(Object.freeze));

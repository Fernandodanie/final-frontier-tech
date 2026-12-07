export const COMMERCIAL_SERVICES = [
  {
    id: 'software', section: 'servicio-software', artwork: 'software',
    name: 'Sistemas web a medida', title: ['Sistemas web', 'a medida'],
    category: 'Desarrollo de software', action: 'Consultar desarrollo',
    description: 'Diseñamos sistemas web para los procesos, datos y equipos de tu negocio.',
    secondary: { text: 'Conocer el servicio', url: '#servicio-software' },
  },
  {
    id: 'hosting', section: 'servicio-alojamiento', artwork: 'infraestructura',
    name: 'Alojamiento de sistemas web (dominio + hosting)', title: ['Dominio', 'y hosting'],
    category: 'Alojamiento de sistemas web', action: 'Consultar alojamiento',
    description: 'Publica tu sistema web con dominio, alojamiento y acompañamiento para el despliegue.',
    secondary: { text: 'Ver infraestructura', url: '#infraestructura' },
  },
  {
    id: 'colegios', section: 'servicio-colegios', artwork: 'colegios',
    name: 'Sistema web de incidencias para colegios', title: ['Incidencias', 'para colegios'],
    category: 'Gestión escolar', action: 'Consultar para mi colegio',
    description: 'Registra incidencias escolares y da seguimiento a su atención desde un panel institucional.',
    secondary: { text: 'Conocer el servicio', url: '#servicio-colegios' },
  },
  {
    id: 'barrios', section: 'servicio-barrios', artwork: 'barrios',
    name: 'Sistema web de incidencias para barrios', title: ['Incidencias', 'para barrios'],
    category: 'Gestión vecinal', action: 'Consultar para mi barrio',
    description: 'Reporta incidencias comunitarias y consulta el estado de su atención.',
    upcoming: 'Próximamente: videovigilancia',
  },
  {
    id: 'ventas', section: 'servicio-integracion', artwork: 'ventas', demonstration: 'automatizacion',
    name: 'Venta automatizada por redes sociales', title: ['Venta automatizada', 'en redes sociales'],
    category: 'Automatización comercial', action: 'Consultar automatización',
    description: 'Conecta consultas, catálogo y pedidos en un flujo comercial que tu equipo pueda supervisar.',
    secondary: { text: 'Ver cómo funciona', url: '#servicio-integracion' },
  },
  {
    id: 'capacitacion-ia', section: 'servicio-capacitacion', artwork: 'capacitacion',
    name: 'Capacitación a empresas para mejorar el rendimiento apoyado por inteligencia artificial',
    title: ['Capacitación', 'empresarial en IA'],
    category: 'Formación para equipos', action: 'Consultar capacitación',
    description: 'Capacita a tu equipo para aplicar IA a tareas reales, mejorar procesos y revisar la calidad de los resultados.',
  },
];

export function findCommercialService(id) {
  return COMMERCIAL_SERVICES.find(service => service.id === id);
}

export function serviceContactHref(id) {
  return '/?servicio=' + id + '#contacto';
}

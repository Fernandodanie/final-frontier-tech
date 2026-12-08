# Despliegue Docker en VPS — Final Frontier Tech (Proxmox + VM-FFT)

Guía operativa para desplegar la plataforma comercial **Final Frontier Tech (`fft-landing`)** en la máquina virtual compartida **VM-FFT** (`Ubuntu 24.04 LTS`, `10.30.0.16`, subred `vmbr1` `10.30.0.0/24`) sin interferir con otros proyectos alojados en el mismo servidor.

---

## 1. Arquitectura del contenedor y aislamiento

| Parámetro | Valor para FFT | Nota de aislamiento |
| --- | --- | --- |
| Proyecto Compose | `fft-landing` | Independiente de `seguimientos` u otros equipos |
| Servicio / Imagen | `landing` / `fft-landing` | Contenedor único Node.js (`node:22.23.5-bookworm-slim`) |
| Red Docker | `fft-landing-net` (`bridge`) | Red propia creada y administrada por Compose |
| Directorio propuesto en VM | `/opt/proyectos/comerciales/fft-landing` | Confirmar con el administrador antes de clonar |
| Puerto interno | `5500` | Escucha en `0.0.0.0:5500` dentro del contenedor |
| Puerto propuesto en host | `8310` (parametrizable vía `HOST_PORT`) | **No usar `8300`** (reservado por otro equipo) |
| Volúmenes persistentes | Ninguno | No utiliza base de datos; solo `tmpfs` limitado en `/tmp` |
| Endurecimiento | `USER node`, `read_only: true`, `cap_drop: ALL`, `no-new-privileges:true`, `init: true` | Sin privilegios, sin socket Docker, sin `network_mode: host` |
| Recursos iniciales | `mem_limit: 256m`, `cpus: 0.50`, `pids_limit: 64` | Ajustables según mediciones reales |
| Logs | `json-file` (`max-size: 10m`, `max-file: 3`) | Rotación automática |

---

## 2. Requisitos del servidor y confirmación previa

Antes de ejecutar comandos en **VM-FFT**, confirmar con el administrador de infraestructura:

1. Que **Docker Engine** y **Docker Compose Plugin** (`docker compose version`) estén activos.
2. Que el directorio `/opt/proyectos/comerciales/fft-landing` (o la ruta aprobada) esté disponible.
3. Que el puerto de host **`8310`** (o el puerto asignado en `HOST_PORT`) esté libre:
   ```bash
   ss -tulpn | grep 8310
   ```
4. Que la cuenta SSH autorizada pueda abrir reenvío de puertos locales (`AllowTcpForwarding`) para la Etapa 1.

---

## 3. Clonación y actualización del repositorio

Primera instalación:

```bash
sudo mkdir -p /opt/proyectos/comerciales
cd /opt/proyectos/comerciales
git clone https://github.com/Fernandodanie/final-frontier-tech.git fft-landing
cd fft-landing
```

Actualizaciones posteriores (sin reescribir historial):

```bash
cd /opt/proyectos/comerciales/fft-landing
git fetch origin
git pull --ff-only origin main
```

---

## 4. Configuración de `.env`

Copiar la plantilla oficial (`.env` está excluido de Git; no subir nunca `.env` al repositorio):

```bash
cp .env.example .env
```

### Variables clave

- **Docker Compose**: `COMPOSE_PROJECT_NAME=fft-landing`, `BIND_IP=127.0.0.1` (Etapa 1) o `10.30.0.16` (Etapa 2), `HOST_PORT=8310`.
- **Node.js (`server.mjs`)**: `HOST=0.0.0.0`, `PORT=5500`, `NODE_ENV=production`, `APP_MODE=public`.
- **Referencia documental**: `APP_URL=http://localhost:8310` (Etapa 1) o `https://<dominio-oficial>` (Etapa 2). Todos los recursos del frontend son relativos; cambiar el dominio no requiere reconstruir la imagen.

> En `APP_MODE=public`, `server.mjs` bloquea server-side `/admin.html`, `/brand.html`, `/preview.html`, `/design-system.html` y `/design-system/*` (HTTP `404`), además de retirar los enlaces `[data-local-admin]` del HTML servido en `/`. Los archivos administrativos tampoco se copian dentro de la imagen Docker.

---

## 5. Construcción, inicio y verificación (Etapa 1 — Túnel SSH)

Validar configuración y levantar **únicamente** el proyecto `fft-landing`:

```bash
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 landing
```

Comprobar el healthcheck local en la VM:

```bash
curl -fsS http://127.0.0.1:8310/healthz
```

Debe responder `ok` con código HTTP `200` (sin exponer rutas internas, secretos ni diagnósticos).

### Acceso desde el PC del equipo mediante túnel SSH

Tras confirmar usuario y puerto con el administrador:

```bash
ssh -N -L 8310:127.0.0.1:8310 -p 9106 <usuario-autorizado>@<IP_PUBLICA>
```

Abrir en el navegador local:

```text
http://localhost:8310/
```

---

## 6. Publicación futura con Nginx Proxy Manager (Etapa 2)

Cuando se apruebe el dominio oficial y la publicación HTTPS:

1. Editar `.env` en la VM:
   ```dotenv
   BIND_IP=10.30.0.16
   HOST_PORT=8310
   APP_MODE=public
   APP_URL=https://<dominio-oficial>
   ```
2. Recrear únicamente el servicio `landing`:
   ```bash
   docker compose up -d --force-recreate landing
   ```
3. Configurar en **Nginx Proxy Manager** (`10.30.0.5`) un Proxy Host apuntando a:
   ```text
   http://10.30.0.16:8310
   ```
   con certificado SSL Let's Encrypt gestionado por el proxy.

### Advertencia crítica de firewall (Docker + UFW)

Docker publica puertos modificando directamente cadenas de firewall (`iptables`/`nftables`), por lo que el tráfico hacia un puerto enlazado a `10.30.0.16:8310` **puede sortear reglas estándar de UFW**.

Antes de cambiar `BIND_IP` de `127.0.0.1` a `10.30.0.16`, el administrador de infraestructura debe:

- Verificar la versión de Docker y el backend de firewall activo (`iptables` o `nftables`).
- Restringir el tráfico entrante hacia `10.30.0.16:8310` para permitir **únicamente** conexiones procedentes del proxy autorizado **`10.30.0.5`** (usando la cadena `DOCKER-USER` cuando aplique `iptables`, o la política equivalente en `nftables`).
- Nunca publicar el servicio en `0.0.0.0` del host ni abrir el puerto `8310` directamente a Internet.

---

## 7. Operación, logs, actualización y recuperación

Todas las operaciones deben ejecutarse dentro de `/opt/proyectos/comerciales/fft-landing` para afectar exclusivamente a `fft-landing`:

- **Revisar logs**:
  ```bash
  docker compose logs -f --tail=100 landing
  ```
- **Medir consumo de recursos** (RAM/CPU):
  ```bash
  docker stats --no-stream $(docker compose ps -q landing)
  ```
- **Actualizar imagen tras `git pull --ff-only`**:
  ```bash
  docker compose up -d --build landing
  ```
- **Reinicio controlado**:
  ```bash
  docker compose restart landing
  ```
- **Detener exclusivamente el servicio FFT**:
  ```bash
  docker compose down
  ```
- **Recuperación (rollback) hacia una versión estable de Git**:
  ```bash
  git log --oneline -n 5
  git checkout <commit-estable>
  docker compose up -d --build landing
  ```
  *(Para regresar a la rama principal tras la verificación: `git checkout main`.)*

> **Prohibido en VM compartida**: nunca ejecutar `docker system prune -a`, `docker volume prune` ni comandos globales de limpieza que puedan eliminar imágenes, redes o volúmenes de otros proyectos.

---

## 8. Persistencia, contenido comercial y limitaciones actuales

- **Sin base de datos ni migraciones**: no existe PostgreSQL ni otro motor de base de datos en esta etapa.
- **Persistencia local del navegador**: `IndexedDB` (`tech_landing_studio_v1`) y `localStorage` (`tech-landing-brand-v1`) viven en el navegador de cada visitante, no dentro del contenedor Docker.
  - Todo visitante nuevo en el VPS recibe automáticamente la identidad **Blue Titanium**, el logotipo oficial, los **6 banners comerciales** (catálogo v2), el portafolio Bento, los 6 casos de estudio, Universo FFT, los 4 laboratorios, Quick Explorer y Smart Consultation.
  - Los cambios realizados localmente en Banner Studio, marca o equipo en el PC de desarrollo **no se transfieren automáticamente** al servidor ni se sincronizan entre visitantes.
- **Sin administración remota ni envíos de formulario**: las interfaces `/admin.html`, `/brand.html`, `/preview.html` y `/design-system.html` permanecen bloqueadas en `APP_MODE=public`. El asistente Smart Consultation prepara y copia el resumen localmente indicando de forma explícita que no se envía automáticamente.
- **Futuras variables**: `CORS_ORIGIN`, `COOKIE_SECURE` y `trust proxy` se incorporarán únicamente cuando exista backend con API, cookies o autenticación corporativa.

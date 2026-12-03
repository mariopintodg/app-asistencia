// Configuración de Day.js
if (typeof dayjs === 'undefined') { window.dayjs = function() { return { format: () => '2026-08', add: () => window.dayjs(), subtract: () => window.dayjs(), daysInMonth: () => 31, startOf: () => window.dayjs(), day: () => 1 }; }; window.dayjs.locale = function(){}; }
dayjs.locale('es');

const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// Estado Global de la App
const getLS = (k, d) => { try { const i = localStorage.getItem(k); return i ? JSON.parse(i) : d; } catch(e) { return d; } };
const state = {
    trabajadores: getLS('trabajadores', []),
    obras: getLS('obras', []),
    asistencia: getLS('asistencia', {}),
    adelantos: getLS('adelantos', {}),
    notas: getLS('notas', {}),
    feriados: {
        "2026-01-01": "Año Nuevo",
        "2026-04-03": "Viernes Santo",
        "2026-04-04": "Sábado Santo",
        "2026-05-01": "Día del Trabajo",
        "2026-05-21": "Glorias Navales",
        "2026-06-21": "Pueblos Indígenas",
        "2026-06-29": "San Pedro y San Pablo",
        "2026-07-16": "Virgen del Carmen",
        "2026-08-15": "Asunción de la Virgen",
        "2026-09-18": "Independencia Nacional",
        "2026-09-19": "Glorias del Ejército",
        "2026-10-12": "Encuentro de Dos Mundos",
        "2026-10-31": "Iglesias Evangélicas",
        "2026-11-01": "Todos los Santos",
        "2026-12-08": "Inmaculada Concepción",
        "2026-12-25": "Navidad"
    },
    currentMesAsistencia: dayjs(),
    currentMesReporte: dayjs(),
    trabajadorSeleccionadoAsistencia: null,
    // Preferencia de interfaz (solo de este dispositivo, NO se guarda en Firestore)
    filtroEquipo: 'activos',
    pincel: (function(){ try { return localStorage.getItem('ui_pincel') || ''; } catch(e) { return ''; } })()
};

// Feriados nacionales de Chile precargados. Son solo de lectura: NO se guardan en Firestore.
// Los feriados guardados en state.feriados (Firestore) tienen prioridad sobre estos.
const FERIADOS_BASE = {
    "2026-01-01": "Año Nuevo", "2026-04-03": "Viernes Santo", "2026-04-04": "Sábado Santo",
    "2026-05-01": "Día del Trabajo", "2026-05-21": "Glorias Navales", "2026-06-21": "Pueblos Indígenas",
    "2026-06-29": "San Pedro y San Pablo", "2026-07-16": "Virgen del Carmen", "2026-08-15": "Asunción de la Virgen",
    "2026-09-18": "Independencia Nacional", "2026-09-19": "Glorias del Ejército", "2026-10-12": "Encuentro de Dos Mundos",
    "2026-10-31": "Iglesias Evangélicas", "2026-11-01": "Todos los Santos", "2026-12-08": "Inmaculada Concepción",
    "2026-12-25": "Navidad",
    "2027-01-01": "Año Nuevo", "2027-03-26": "Viernes Santo", "2027-03-27": "Sábado Santo",
    "2027-05-01": "Día del Trabajo", "2027-05-21": "Glorias Navales", "2027-06-21": "Pueblos Indígenas",
    "2027-06-28": "San Pedro y San Pablo", "2027-07-16": "Virgen del Carmen", "2027-08-15": "Asunción de la Virgen",
    "2027-09-17": "Feriado Fiestas Patrias", "2027-09-18": "Independencia Nacional", "2027-09-19": "Glorias del Ejército",
    "2027-10-11": "Encuentro de Dos Mundos", "2027-10-31": "Iglesias Evangélicas", "2027-11-01": "Todos los Santos",
    "2027-12-08": "Inmaculada Concepción", "2027-12-25": "Navidad"
};
const feriadoDe = (fechaStr) => (state.feriados && state.feriados[fechaStr]) || FERIADOS_BASE[fechaStr] || '';

// Colores para distinguir obras en el ingreso rápido (según posición en la lista de obras)
const COLORES_OBRA = ['var(--blue)', 'var(--orange)', 'var(--green)', 'var(--purple)', 'var(--pink)', 'var(--indigo)', 'var(--teal)', 'var(--brown)', 'var(--red)', 'var(--yellow)'];
const PINCEL_BORRAR = '__borrar';
const inicioApp = Date.now();
let cloudReady = false;      // true cuando llegó el primer snapshot de Firestore
let arrastre = null;         // estado del arrastre de rango en el calendario
let ultimoArrastre = 0;      // para ignorar el click que sigue a un arrastre
let toastTimer = null;
const APP_VERSION = 'v66';
let listaEstado = null;       // estado de la hoja "Pasar lista"
const CAMPOS = ['trabajadores', 'obras', 'asistencia', 'adelantos', 'notas', 'feriados'];
let syncBloqueada = false;   // true mientras este dispositivo tenga datos sin subir y no se haya resuelto
let nubePendiente = null;    // último documento recibido de la nube mientras está bloqueada

// Utilidades para formatear moneda
const formatoMoneda = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
});

// Escapa texto del usuario antes de insertarlo como HTML
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyCWXglZgC6iuNk2BFuO4-vFX44hSTeDnWY",
  authDomain: "asistenciaapp-d23b0.firebaseapp.com",
  projectId: "asistenciaapp-d23b0",
  storageBucket: "asistenciaapp-d23b0.firebasestorage.app",
  messagingSenderId: "1097482562782",
  appId: "1:1097482562782:web:aa1ac1a9a32f2dda83264f"
};
if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
}
const db = typeof firebase !== 'undefined' ? firebase.firestore() : null;

// App Controller
const app = {
    init: function() {
        const urlParams = new URLSearchParams(window.location.search);
        const wId = urlParams.get('worker');
        const m = parseInt(urlParams.get('m'));
        const y = parseInt(urlParams.get('y'));
        const oldLink = urlParams.get('resumen');
        
        if (wId && m && y && db) {
            document.querySelector('.app-container').style.display = 'none';
            document.getElementById('worker-viewer').style.display = 'block';
            this.setupWorkerLiveViewer(wId, m, y);
            return;
        } else if (oldLink) {
            document.querySelector('.app-container').style.display = 'none';
            document.getElementById('worker-viewer').style.display = 'block';
            this.renderWorkerSummaryStatic(oldLink);
            return;
        }

        try { this.prepararInterfaz(); } catch(e) { console.error("Error en prepararInterfaz:", e); }
        try { this.loadData(); } catch(e) { console.error("Error en loadData:", e); }
        try { this.setupNavigation(); } catch(e) { console.error("Error en setupNavigation:", e); }
        
        // Configurar menú móvil
        const menuBtn = document.getElementById('mobile-menu-btn');
        const sidebar = document.getElementById('sidebar');
        if(menuBtn && sidebar) {
            // Cerrar sidebar si se hace clic fuera en modo móvil
            document.addEventListener('click', (e) => {
                if (window.innerWidth <= 768 && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) {
                    sidebar.classList.remove('sidebar-open');
                }
            });
        }

        // Migración de datos antiguos: Adelantos mensuales a diarios
        try {
            if (state.adelantos) {
                let migrated = false;
                Object.keys(state.adelantos).forEach(mes => {
                    Object.keys(state.adelantos[mes]).forEach(tId => {
                        if (typeof state.adelantos[mes][tId] === 'number' || typeof state.adelantos[mes][tId] === 'string') {
                            const monto = parseInt(state.adelantos[mes][tId]);
                            state.adelantos[mes][tId] = {};
                            if (monto > 0) {
                                const primerDia = `${mes}-01`;
                                state.adelantos[mes][tId][primerDia] = {
                                    monto: monto,
                                    timestamp: dayjs().format('DD/MM/YYYY HH:mm')
                                };
                            }
                            migrated = true;
                        }
                    });
                });
                if (migrated) this.guardarDatos('adelantos', state.adelantos);
            }
        } catch(e) { console.error("Error migrating adelantos", e); }

        // Renderizar vistas iniciales
        try { this.renderTrabajadores(); } catch(e) { console.error(e); }
        try { this.renderObras(); } catch(e) { console.error(e); }
        try { this.updateSelects(); } catch(e) { console.error(e); }
        try { this.updateDashboard(); } catch(e) { console.error(e); }
    },

    loadData: function() {
        let hasLocalData = false;
        CAMPOS.forEach(f => {
            const data = localStorage.getItem(f);
            if (data) {
                state[f] = JSON.parse(data);
                if (f === 'trabajadores' && state.trabajadores.length > 0) hasLocalData = true;
            }
        });

        if (db) {
            db.collection('appData').doc('estado').onSnapshot(doc => {
                this.avisoSync('');
                if (doc.exists) {
                    const cloudData = doc.data();

                    // PROTECCIÓN DE DATOS LOCALES: si este dispositivo tiene datos que nunca llegaron
                    // a la nube (por ejemplo porque Firestore estuvo rechazando escrituras), NO se
                    // reemplazan por los de la nube sin preguntar.
                    const pendiente = localStorage.getItem('sync_pendiente') === '1' ||
                        (hasLocalData && !localStorage.getItem('sync_revisado'));
                    if (syncBloqueada || pendiente) {
                        if (this.igualQueLocal(cloudData)) {
                            this.marcarSincronizado();
                        } else {
                            nubePendiente = cloudData;
                            cloudReady = true; // se puede seguir trabajando en local
                            if (!syncBloqueada) {
                                syncBloqueada = true;
                                this.abrirRecuperacion();
                            }
                            this.avisoSync('Este dispositivo tiene datos que no están en la nube.', true);
                            return;
                        }
                    }

                    this.aplicarNube(cloudData);
                    localStorage.setItem('sync_revisado', '1');
                } else if (hasLocalData) {
                    db.collection('appData').doc('estado').set(this.docCompleto())
                        .then(() => this.marcarSincronizado())
                        .catch(err => this.falloGuardado(err));
                }
            }, err => {
                console.error("Firebase listen error: ", err);
                const denegado = err && err.code === 'permission-denied';
                this.avisoSync(denegado
                    ? 'Sin acceso a la nube (permiso denegado). Los datos se están guardando SOLO en este dispositivo.'
                    : 'Sin conexión con la nube. Los datos se guardan en este dispositivo.');
            });
        }
    },

    // Reemplaza el estado local por el de la nube (flujo normal de sincronización)
    aplicarNube: function(cloudData) {
        state.trabajadores = cloudData.trabajadores || [];
        state.obras = cloudData.obras || [];
        state.asistencia = cloudData.asistencia || {};
        state.adelantos = cloudData.adelantos || {};
        state.notas = cloudData.notas || {};
        state.feriados = cloudData.feriados || {};

        this.updateSelects();
        this.updateDashboard();
        this.renderTrabajadores();
        this.renderObras();
        if (listaEstado && document.getElementById('modal-lista').classList.contains('active') && !this.listaDirty()) this.cambiarFechaLista(listaEstado.fecha, true);
        cloudReady = true;
        if (!arrastre) this.renderCalendario();
        const vistaReportes = document.getElementById('view-reportes');
        if (vistaReportes && vistaReportes.classList.contains('active')) this.renderReporte();

        CAMPOS.forEach(f => localStorage.setItem(f, JSON.stringify(state[f])));
    },

    // ---------- Sincronización segura ----------
    igualQueLocal: function(cloudData) {
        const norm = (v) => {
            if (Array.isArray(v)) return v.map(norm);
            if (v && typeof v === 'object') {
                const o = {};
                Object.keys(v).sort().forEach(k => {
                    const n = norm(v[k]);
                    // un objeto vacío equivale a que no exista
                    if (!(n && typeof n === 'object' && !Array.isArray(n) && Object.keys(n).length === 0)) o[k] = n;
                });
                return o;
            }
            return v;
        };
        return CAMPOS.every(f => {
            const vacio = (f === 'trabajadores' || f === 'obras') ? [] : {};
            return JSON.stringify(norm(cloudData[f] || vacio)) === JSON.stringify(norm(state[f] || vacio));
        });
    },

    marcarSincronizado: function() {
        localStorage.removeItem('sync_pendiente');
        localStorage.setItem('sync_revisado', '1');
        syncBloqueada = false;
        nubePendiente = null;
        cloudReady = true;
        this.avisoSync('');
    },

    falloGuardado: function(err) {
        console.error('No se pudo guardar en la nube:', err);
        localStorage.setItem('sync_pendiente', '1');
        this.avisoSync('No se pudo guardar en la nube. El cambio quedó guardado SOLO en este dispositivo.');
    },

    // Franja de aviso sobre el estado de la nube ('' la oculta)
    avisoSync: function(texto, conBoton) {
        let el = document.getElementById('sync-banner');
        document.body.classList.toggle('con-banner', !!texto);
        if (!texto) { if (el) el.style.display = 'none'; return; }
        if (!el) {
            el = document.createElement('div');
            el.id = 'sync-banner';
            el.className = 'sync-banner';
            document.body.appendChild(el);
        }
        el.innerHTML = '';
        const span = document.createElement('span');
        span.innerText = texto;
        el.appendChild(span);
        if (conBoton) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.innerText = 'Resolver';
            btn.onclick = () => this.abrirRecuperacion();
            el.appendChild(btn);
        }
        el.style.display = 'flex';
    },

    resumenDatos: function(d) {
        let jornadas = 0, ultimo = '';
        Object.values(d.asistencia || {}).forEach(porTrab => Object.values(porTrab || {}).forEach(dias => {
            Object.keys(dias || {}).forEach(f => { jornadas++; if (f > ultimo) ultimo = f; });
        }));
        return {
            trabajadores: (d.trabajadores || []).length,
            obras: (d.obras || []).length,
            jornadas: jornadas,
            ultimo: ultimo ? dayjs(ultimo).format('DD/MM/YYYY') : 'sin registros'
        };
    },

    abrirRecuperacion: function() {
        const modal = document.getElementById('modal-recuperacion');
        if (!modal || !nubePendiente) return;
        const fila = (titulo, r) => `<div class="recup-col"><h4>${titulo}</h4>
            <p><b>${r.jornadas}</b> jornadas</p><p>Último día: <b>${r.ultimo}</b></p>
            <p>${r.trabajadores} trabajadores · ${r.obras} obras</p></div>`;
        document.getElementById('recup-comparacion').innerHTML =
            fila('Este dispositivo', this.resumenDatos(state)) + fila('La nube', this.resumenDatos(nubePendiente));
        modal.classList.add('active');
    },

    // Sube los datos de ESTE dispositivo y reemplaza los de la nube
    recuperacionSubir: function() {
        if (!db) return;
        const antes = nubePendiente;
        // Copia de lo que había en la nube, por si acaso
        try { if (antes) localStorage.setItem('respaldo_nube_anterior', JSON.stringify({ fecha: new Date().toISOString(), datos: antes })); } catch (e) {}
        db.collection('appData').doc('estado').set(this.docCompleto()).then(() => {
            this.marcarSincronizado();
            this.cerrarModal('modal-recuperacion');
            this.toast('Datos de este dispositivo subidos a la nube.');
        }).catch(err => {
            this.falloGuardado(err);
            this.toast('No se pudo subir: la nube rechazó la escritura.');
        });
    },

    // Descarta los datos de este dispositivo (dejando un respaldo) y usa los de la nube
    recuperacionUsarNube: function() {
        if (!nubePendiente) return;
        if (!confirm('Se reemplazarán los datos de este dispositivo por los de la nube. Antes se descargará un respaldo. ¿Continuar?')) return;
        try { localStorage.setItem('respaldo_local_anterior', JSON.stringify({ fecha: new Date().toISOString(), datos: this.docCompleto() })); } catch (e) {}
        this.descargarRespaldo();
        const nube = nubePendiente;
        this.marcarSincronizado();
        this.aplicarNube(nube);
        this.cerrarModal('modal-recuperacion');
        this.toast('Se cargaron los datos de la nube.');
    },

    // Descarga un archivo .json con todos los datos de este dispositivo
    descargarRespaldo: function() {
        try {
            const contenido = JSON.stringify({ app: 'asistencia-obras', version: APP_VERSION, fecha: new Date().toISOString(), datos: this.docCompleto() }, null, 2);
            const blob = new Blob([contenido], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'respaldo_asistencia_' + dayjs().format('YYYY-MM-DD_HHmm') + '.json';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            this.toast('Respaldo descargado.');
        } catch (e) {
            console.error(e);
            this.toast('No se pudo generar el respaldo.');
        }
    },

    // --- Navegación ---
    setupNavigation: function() {
        const navItems = document.querySelectorAll('.nav-item');
        const views = document.querySelectorAll('.view-section');

        navItems.forEach(item => {
            item.addEventListener('click', () => {
                // Quitar active de navs
                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');

                // Mostrar vista
                const targetId = item.getAttribute('data-target');
                views.forEach(view => {
                    if (view.id === targetId) {
                        view.classList.add('active');
                        // Actualizar datos si es necesario al entrar a la vista
                        try {
                            if(targetId === 'dashboard') this.updateDashboard();
                            if(targetId === 'asistencia') {
                                const sel = document.getElementById('select-trabajador-asistencia');
                                const act = this.trabajadoresActivos();
                                if (sel && !sel.value && act.length) { this.seleccionarTrabajador(act[0].id); }
                                else this.renderCalendario();
                                this.renderStrip();
                            }
                            if(targetId === 'trabajadores') this.renderTrabajadores();
                            if(targetId === 'obras') this.renderObras();
                            if(targetId === 'view-reportes') this.renderReporte();
                        } catch(e) { console.error("Error al actualizar vista:", e); }
                        const main = document.querySelector('.main-content');
                        if (main) main.scrollTop = 0;
                    } else {
                        view.classList.remove('active');
                    }
                });
                
                // Cerrar sidebar en móviles tras hacer clic
                if (window.innerWidth <= 768) {
                    const sidebar = document.getElementById('sidebar');
                    if (sidebar) sidebar.classList.remove('sidebar-open');
                }
            });
        });
    },

    // --- Modales ---
    abrirModal: function(modalId, idToEdit = null) {
        const modal = document.getElementById(modalId);
        modal.classList.add('active');
        
        // Limpiar form
        const form = modal.querySelector('form');
        if (form) form.reset();

        // Si es edición de trabajador
        if (modalId === 'modal-trabajador' && idToEdit) {
            const t = state.trabajadores.find(x => x.id === idToEdit);
            if (t) {
                document.getElementById('titulo-modal-trabajador').innerText = "Editar";
                document.getElementById('trabajador-id').value = t.id;
                document.getElementById('trabajador-nombre').value = t.nombre || '';
                document.getElementById('trabajador-rut').value = t.rut || '';
                document.getElementById('trabajador-especialidad').value = t.especialidad || '';
                document.getElementById('trabajador-sueldo').value = t.sueldo || '';
                document.getElementById('trabajador-activo').checked = this.estaActivo(t);
            }
            this.prepararFormTrabajador(true);
        } else if (modalId === 'modal-trabajador') {
            document.getElementById('titulo-modal-trabajador').innerText = "Nuevo trabajador";
            document.getElementById('trabajador-id').value = "";
            document.getElementById('trabajador-activo').checked = true;
            this.prepararFormTrabajador(false);
            setTimeout(() => { const n = document.getElementById('trabajador-nombre'); if (n && window.innerWidth > 899) n.focus(); }, 350);
        }

        // Si es edición de obra
        if (modalId === 'modal-obra' && idToEdit) {
            const o = state.obras.find(x => x.id === idToEdit);
            if (o) {
                document.getElementById('titulo-modal-obra').innerText = "Editar faena";
                document.getElementById('obra-id').value = o.id;
                document.getElementById('obra-nombre').value = o.nombre || '';
                document.getElementById('obra-direccion').value = o.direccion || '';
                document.getElementById('obra-estado').value = o.estado || 'Activa';
            }
            document.getElementById('btn-eliminar-obra').style.display = '';
        } else if (modalId === 'modal-obra') {
            document.getElementById('titulo-modal-obra').innerText = "Nueva faena";
            document.getElementById('obra-id').value = "";
            document.getElementById('obra-estado').value = 'Activa';
            document.getElementById('btn-eliminar-obra').style.display = 'none';
        }
    },

    cerrarModal: function(modalId) {
        document.getElementById(modalId).classList.remove('active');
    },

    // --- Trabajadores ---
    guardarTrabajador: function(e) {
        e.preventDefault();
        const id = document.getElementById('trabajador-id').value;
        const nombre = document.getElementById('trabajador-nombre').value.trim();
        const rut = document.getElementById('trabajador-rut').value.trim();
        const especialidad = document.getElementById('trabajador-especialidad').value.trim();
        const sueldo = parseInt(document.getElementById('trabajador-sueldo').value);
        const activo = document.getElementById('trabajador-activo').checked;
        if (!nombre || !(sueldo > 0)) return;

        if (id) {
            // Editar: se conservan todos los campos existentes del trabajador
            const index = state.trabajadores.findIndex(x => x.id === id);
            if (index > -1) {
                const t = Object.assign({}, state.trabajadores[index], { nombre, rut, especialidad, sueldo });
                if (activo) delete t.activo; else t.activo = false;
                state.trabajadores[index] = t;
            }
        } else {
            const t = { id: 't_' + Date.now(), nombre, rut, especialidad, sueldo };
            if (!activo) t.activo = false;
            state.trabajadores.push(t);
        }

        this.guardarDatos('trabajadores', state.trabajadores);
        this.renderTrabajadores();
        this.updateSelects();

        if (this._agregarOtro && !id) {
            // Seguir agregando: se limpia el formulario y la hoja queda abierta
            document.getElementById('form-trabajador').reset();
            document.getElementById('trabajador-id').value = '';
            document.getElementById('trabajador-activo').checked = true;
            this.prepararFormTrabajador(false);
            this.toast(`${nombre} agregado`);
            document.getElementById('trabajador-nombre').focus();
            return;
        }
        this.cerrarModal('modal-trabajador');
        this.toast(id ? 'Cambios guardados' : `${nombre} agregado al equipo`);
    },

    eliminarTrabajador: function(id) {
        const t = state.trabajadores.find(x => x.id === id);
        if (!t) return;
        if (confirm(`¿Eliminar a ${t.nombre}?\n\nSi solo dejó de trabajar contigo, es mejor APAGARLO: así no aparece en la lista pero conservas sus datos.\n\nSu asistencia histórica se mantiene en la base de datos.`)) {
            state.trabajadores = state.trabajadores.filter(x => x.id !== id);
            this.guardarDatos('trabajadores', state.trabajadores);
            this.cerrarModal('modal-trabajador');
            this.cerrarModal('modal-persona');
            this.renderTrabajadores();
            this.updateSelects();
            this.renderCalendario();
            this.toast('Trabajador eliminado');
        }
    },

    cambiarFeriado: function(fechaStr) {
        if (!fechaStr) return;
        const actual = feriadoDe(fechaStr);
        const nuevo = prompt(`Nombre del feriado para el ${dayjs(fechaStr).format('DD/MM/YYYY')} (deje en blanco para eliminar):`, actual);

        if (nuevo !== null) {
            if (nuevo.trim() === '') {
                delete state.feriados[fechaStr];
            } else {
                state.feriados[fechaStr] = nuevo.trim();
            }
            this.guardarDatos('feriados', state.feriados);
            this.renderCalendario();
        }
    },

    // --- WORKER VIEWER & SHARING ---
    // =====================================================================
    //  v66 — Visor público del trabajador (link en vivo), estilo iOS
    //  Formato de links sin cambios: ?worker=<id>&m=<mes>&y=<año>  y  ?resumen=<base64>
    // =====================================================================
    compartirResumen: function() {
        if (!state.currentTrabajadorAsistencia || !state.currentMesAsistencia) return;
        const trabajador = state.trabajadores.find(t => t.id === state.currentTrabajadorAsistencia);
        if (!trabajador) return;

        const dateKey = state.currentMesAsistencia.format('YYYY-MM');
        const m = state.currentMesAsistencia.month() + 1;
        const y = state.currentMesAsistencia.year();
        let url = '';
        if (typeof db !== 'undefined' && db) {
            url = `${window.location.origin}${window.location.pathname}?worker=${trabajador.id}&m=${m}&y=${y}`;
        } else {
            const data = {
                t: { n: trabajador.nombre, r: trabajador.rut, s: trabajador.sueldo },
                m, y,
                a: (state.asistencia[dateKey] || {})[trabajador.id] || {},
                ad: (state.adelantos[dateKey] || {})[trabajador.id] || {},
                n: (state.notas[dateKey] || {})[trabajador.id] || {},
                f: state.feriados || {},
                o: state.obras || []
            };
            url = `${window.location.origin}${window.location.pathname}?resumen=${btoa(encodeURIComponent(JSON.stringify(data)))}`;
        }
        const text = `Hola ${this.primerNombre(trabajador.nombre)}, aquí puedes ver en vivo tus días trabajados y lo que te corresponde de ${meses[m - 1]} ${y}:`;
        const copiar = () => {
            const listo = () => this.toast('Link copiado. Pégalo en WhatsApp.');
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(`${text} ${url}`).then(listo, () => prompt('Copia este enlace:', url));
            else prompt('Copia este enlace:', url);
        };
        if (navigator.share) {
            navigator.share({ title: 'Mi asistencia', text, url }).catch(err => { if (err && err.name !== 'AbortError') copiar(); });
        } else {
            copiar();
        }
    },

    wvMensaje: function(icono, titulo, texto) {
        const cont = document.getElementById('wv-contenido');
        if (cont) cont.innerHTML = `<div class="wv-mensaje"><i class="ph-duotone ${icono}"></i><h2>${esc(titulo)}</h2><p>${esc(texto)}</p></div>`;
    },

    setupWorkerLiveViewer: function(wId, m, y) {
        window.currentWorkerId = wId;
        window.currentWorkerMes = `${y}-${String(m).padStart(2, '0')}`;
        db.collection('appData').doc('estado').onSnapshot(doc => {
            if (!doc.exists) { this.wvMensaje('ph-cloud-slash', 'Sin datos', 'Todavía no hay información publicada.'); return; }
            window.currentWorkerCloudData = doc.data();
            this.cambiarMesWorker(window.currentWorkerMes, true);
        }, err => {
            console.error('Visor: error de conexión', err);
            this.wvMensaje('ph-wifi-slash', 'No se pudo conectar', 'Revisa tu conexión a internet e intenta abrir el link otra vez.');
        });
    },

    cambiarMesWorker: function(mesKey, vivo) {
        const cloudData = window.currentWorkerCloudData;
        const wId = window.currentWorkerId;
        if (!cloudData) return;
        const trabajador = (cloudData.trabajadores || []).find(t => t.id === wId);
        if (!trabajador) { this.wvMensaje('ph-user-circle-minus', 'Trabajador no encontrado', 'Este link ya no es válido. Pide uno nuevo a tu jefe de obra.'); return; }
        window.currentWorkerMes = mesKey;
        const [y, m] = mesKey.split('-');

        // Meses disponibles: donde tenga asistencia o adelantos, más el pedido
        const set = new Set([mesKey]);
        ['asistencia', 'adelantos'].forEach(campo => Object.keys(cloudData[campo] || {}).forEach(mk => {
            if ((cloudData[campo][mk] || {})[wId]) set.add(mk);
        }));
        const mesesDisp = Array.from(set).sort().reverse();

        this.renderWorkerDOM({
            t: { n: trabajador.nombre, r: trabajador.rut, s: trabajador.sueldo, e: trabajador.especialidad, id: wId },
            m: parseInt(m), y: parseInt(y),
            a: ((cloudData.asistencia || {})[mesKey] || {})[wId] || {},
            ad: ((cloudData.adelantos || {})[mesKey] || {})[wId] || {},
            n: ((cloudData.notas || {})[mesKey] || {})[wId] || {},
            f: cloudData.feriados || {},
            o: cloudData.obras || []
        }, { vivo: true, meses: mesesDisp, actual: mesKey });
        if (vivo) {
            const el = document.getElementById('wv-actualizado');
            if (el) el.innerText = `Actualizado ${dayjs().format('DD/MM HH:mm')}`;
        }
    },

    renderWorkerSummaryStatic: function(base64Data) {
        try {
            const data = JSON.parse(decodeURIComponent(atob(base64Data)));
            this.renderWorkerDOM(data, { vivo: false });
        } catch (e) {
            console.error('Link inválido', e);
            this.wvMensaje('ph-link-break', 'Link dañado', 'El enlace está incompleto. Pide uno nuevo a tu jefe de obra.');
        }
    },

    renderWorkerDOM: function(data, opts) {
        opts = opts || {};
        const cont = document.getElementById('wv-contenido');
        if (!cont) return;
        try {
            const obras = data.o || [];
            const colorDe = (id) => { const i = obras.findIndex(o => o.id === id); return i === -1 ? 'var(--gray)' : COLORES_OBRA[i % COLORES_OBRA.length]; };
            const nombreDe = (id) => { const o = obras.find(x => x.id === id); return o ? o.nombre : 'Faena'; };
            const sueldo = parseInt(data.t.s) || 0;
            const dias = Object.keys(data.a || {}).length;
            const adelList = Object.keys(data.ad || {}).sort().map(f => ({ f, monto: (data.ad[f] && data.ad[f].monto) || 0 })).filter(x => x.monto);
            const totalAd = adelList.reduce((a, x) => a + x.monto, 0);
            const ganado = dias * sueldo;
            const pagar = ganado - totalAd;
            const mk = `${data.y}-${String(data.m).padStart(2, '0')}`;
            const base = dayjs(mk + '-01');
            const hoyStr = dayjs().format('YYYY-MM-DD');
            const porObra = {};
            Object.values(data.a || {}).forEach(o => { porObra[o] = (porObra[o] || 0) + 1; });
            const notas = Object.keys(data.n || {}).sort().filter(f => data.n[f]);
            const tId = data.t.id || data.t.n;

            // Calendario
            const offset = (base.day() + 6) % 7;
            let cal = '';
            for (let i = 0; i < offset; i++) cal += '<div class="wv-cd vacio"></div>';
            for (let d = 1; d <= base.daysInMonth(); d++) {
                const f = base.date(d).format('YYYY-MM-DD');
                const o = (data.a || {})[f];
                const fer = (data.f || {})[f] || (data.f || {})[String(d)] || FERIADOS_BASE[f];
                const dom = base.date(d).day() === 0;
                const ad = (data.ad || {})[f];
                cal += `<div class="wv-cd ${o ? 'on' : ''} ${dom || fer ? 'libre' : ''} ${f === hoyStr ? 'hoy' : ''}" ${o ? `style="--obra-color:${colorDe(o)}"` : ''}>
                    <b>${d}</b>
                    ${o ? `<span class="wv-cd-o">${esc(nombreDe(o))}</span>` : (fer ? `<span class="wv-cd-f">${esc(fer)}</span>` : '')}
                    ${ad && ad.monto ? `<span class="wv-cd-ad">−${this.plataCorta(ad.monto)}</span>` : ''}
                    ${(data.n || {})[f] ? '<i class="wv-cd-nota"></i>' : ''}
                </div>`;
            }

            const mesesChips = (opts.meses || []).length > 1 ? `<div class="chips-scroll wv-meses">${opts.meses.map(x => {
                const t = dayjs(x + '-01').format('MMMM YYYY');
                return `<button type="button" class="mini-chip ${x === opts.actual ? 'activo' : ''}" data-mk="${x}">${t.charAt(0).toUpperCase() + t.slice(1)}</button>`;
            }).join('')}</div>` : '';
            const mesTxt = base.format('MMMM YYYY');

            cont.innerHTML = `
                <div class="wv-hero">
                    <span class="avatar lg" style="--av:${this.colorPersona(tId)}">${esc(this.iniciales(data.t.n))}</span>
                    <h1>${esc(data.t.n)}</h1>
                    <p>${[data.t.e, data.t.r].filter(Boolean).map(esc).join(' · ')}</p>
                </div>
                ${mesesChips}
                <div class="wv-total">
                    <span class="wv-total-l">Te corresponde · <span class="cap1">${mesTxt}</span></span>
                    <span class="wv-total-v">${this.plata(pagar)}</span>
                    <span class="wv-total-s">${dias} ${dias === 1 ? 'día' : 'días'} × ${this.plata(sueldo)}${totalAd ? ` − ${this.plata(totalAd)} en adelantos` : ''}</span>
                </div>
                <div class="tiles">
                    <div class="tile"><b>${dias}</b><span>días</span></div>
                    <div class="tile"><b>${this.plataCorta(ganado)}</b><span>ganado</span></div>
                    <div class="tile rojo"><b>${this.plataCorta(totalAd)}</b><span>adelantos</span></div>
                </div>
                <div class="wv-card">
                    <h3>Mis días</h3>
                    <div class="wv-cal-h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => `<span class="${i === 6 ? 'rojo' : ''}">${x}</span>`).join('')}</div>
                    <div class="wv-cal">${cal}</div>
                    ${Object.keys(porObra).length ? `<div class="wv-ley">${Object.keys(porObra).map(o => `<span style="--obra-color:${colorDe(o)}"><i class="wf-dot"></i>${esc(nombreDe(o))} · ${porObra[o]} ${porObra[o] === 1 ? 'día' : 'días'}</span>`).join('')}</div>` : '<p class="wv-nada">Aún no hay días registrados este mes.</p>'}
                </div>
                ${adelList.length ? `<div class="wv-card"><h3>Adelantos</h3>${adelList.map(a => `<div class="wv-fila"><span class="cap1">${dayjs(a.f).format('dddd D [de] MMMM')}</span><b class="rojo">−${this.plata(a.monto)}</b></div>`).join('')}
                    <div class="wv-fila total"><span>Total</span><b class="rojo">−${this.plata(totalAd)}</b></div></div>` : ''}
                ${notas.length ? `<div class="wv-card"><h3>Observaciones</h3>${notas.map(f => `<div class="wv-nota"><span>${dayjs(f).format('DD/MM')}</span>${esc(data.n[f])}</div>`).join('')}</div>` : ''}
                <p class="wv-pie">${opts.vivo ? '<span class="wv-vivo"><i></i>En vivo</span> Se actualiza solo cada vez que se registra un día.<br><span id="wv-actualizado"></span>' : 'Resumen enviado por tu jefe de obra.'}</p>`;

            cont.querySelectorAll('.wv-meses .mini-chip').forEach(b => b.onclick = () => { this.cambiarMesWorker(b.dataset.mk); });
            const act = cont.querySelector('.wv-meses .mini-chip.activo');
            if (act && act.scrollIntoView) act.scrollIntoView({ inline: 'center', block: 'nearest' });
            document.title = `${this.primerNombre(data.t.n)} · ${mesTxt}`;
        } catch (e) {
            console.error('Link inválido', e);
            this.wvMensaje('ph-link-break', 'Link dañado', 'El enlace está incompleto. Pide uno nuevo a tu jefe de obra.');
        }
    },

    cambiarTrabajadorAsistencia: function() {
        const select = document.getElementById('select-trabajador-asistencia');
        const shareBtn = document.getElementById('btn-share-resumen');
        state.currentTrabajadorAsistencia = select.value;
        if (shareBtn) shareBtn.style.display = state.currentTrabajadorAsistencia ? '' : 'none';
        this.renderCalendario();
        this.renderStrip();
    },

    // Pasa al trabajador activo anterior/siguiente
    cambiarTrabajadorRelativo: function(delta) {
        const select = document.getElementById('select-trabajador-asistencia');
        const lista = this.trabajadoresActivos();
        const n = lista.length;
        if (!select || n === 0) return;
        let idx = lista.findIndex(t => t.id === select.value);
        idx = idx === -1 ? (delta > 0 ? 0 : n - 1) : (idx + delta + n) % n;
        this.seleccionarTrabajador(lista[idx].id);
    },

    // --- Obras ---
    guardarObra: function(e) {
        e.preventDefault();
        const id = document.getElementById('obra-id').value;
        const nombre = document.getElementById('obra-nombre').value.trim();
        const direccion = document.getElementById('obra-direccion').value.trim();
        const estado = document.getElementById('obra-estado').value;
        if (!nombre) return;

        if (id) {
            const index = state.obras.findIndex(x => x.id === id);
            if (index > -1) state.obras[index] = Object.assign({}, state.obras[index], { nombre, direccion, estado });
        } else {
            state.obras.push({ id: 'o_' + Date.now(), nombre, direccion, estado });
        }

        this.guardarDatos('obras', state.obras);
        this.renderObras();
        this.updateSelects();
        this.updateDashboard();
        this.renderCalendario();
        this.cerrarModal('modal-obra');
        this.toast(id ? 'Faena actualizada' : `Faena "${nombre}" creada`);
    },

    eliminarObra: function(id) {
        const o = state.obras.find(x => x.id === id);
        if (!o) return;
        if (confirm(`¿Eliminar la faena "${o.nombre}"?\n\nSi ya terminó, es mejor marcarla como Terminada: así sus días siguen apareciendo con nombre en los reportes.`)) {
            state.obras = state.obras.filter(x => x.id !== id);
            this.guardarDatos('obras', state.obras);
            this.cerrarModal('modal-obra');
            this.cerrarModal('modal-faena');
            this.renderObras();
            this.updateSelects();
            this.updateDashboard();
            this.renderCalendario();
        }
    },

    // --- Reportes ---
    // =====================================================================
    //  v65 — Reportes rediseñados (pantalla + PDF con el mismo documento)
    //  Nota: el documento usa colores HEX (no color-mix/var) porque
    //  html2canvas no entiende funciones de color modernas.
    // =====================================================================

    cambiarMesReporte: function(delta) {
        state.currentMesAsistencia = state.currentMesAsistencia.add(delta, 'month');
        this.renderReporte();
        this.updateDashboard();
        this.renderCalendario();
    },

    repEstado: function() {
        if (!state.rep) {
            let tipo = 'general';
            try { tipo = localStorage.getItem('ui_rep_tipo') || 'general'; } catch (e) {}
            state.rep = { tipo, trabajador: '', obra: '' };
        }
        return state.rep;
    },

    elegirTipoReporte: function(tipo) {
        const R = this.repEstado();
        R.tipo = tipo;
        try { localStorage.setItem('ui_rep_tipo', tipo); } catch (e) {}
        this.renderReporte();
        const main = document.querySelector('.main-content');
        if (main) main.scrollTop = 0;
    },

    verReporteTrabajador: function(id) {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        const R = this.repEstado();
        R.tipo = 'trabajador';
        R.trabajador = id;
        this.irA('view-reportes');
    },

    colorHex: function(obraId) {
        const HEX = ['#007AFF', '#FF9500', '#34C759', '#AF52DE', '#FF2D55', '#5856D6', '#30B0C7', '#A2845E', '#FF3B30', '#E6B800'];
        const idx = state.obras.findIndex(o => o.id === obraId);
        return idx === -1 ? '#8E8E93' : HEX[idx % HEX.length];
    },
    rgba: function(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
    },
    nombreObra: function(id) { const o = state.obras.find(x => x.id === id); return o ? o.nombre : 'Faena eliminada'; },

    // Datos de un mes, por trabajador
    datosMes: function(mk) {
        const asis = state.asistencia[mk] || {}, adel = state.adelantos[mk] || {}, notas = state.notas[mk] || {};
        const ids = Array.from(new Set(Object.keys(asis).concat(Object.keys(adel), Object.keys(notas))));
        const filas = ids.map(id => {
            const t = state.trabajadores.find(x => x.id === id) || { id, nombre: 'Trabajador eliminado', especialidad: '', sueldo: 0, rut: '' };
            const dias = asis[id] || {};
            const porObra = {};
            Object.values(dias).forEach(o => { porObra[o] = (porObra[o] || 0) + 1; });
            const adelList = Object.keys(adel[id] || {}).sort().map(f => ({ f, monto: (adel[id][f] && adel[id][f].monto) || 0 })).filter(x => x.monto);
            const notaList = Object.keys(notas[id] || {}).sort().map(f => ({ f, txt: notas[id][f] })).filter(x => x.txt);
            const n = Object.keys(dias).length;
            const ganado = n * (t.sueldo || 0);
            const adelantos = adelList.reduce((a, x) => a + x.monto, 0);
            return { t, dias, n, porObra, adelList, notaList, ganado, adelantos, pagar: ganado - adelantos };
        }).filter(r => r.n || r.adelantos || r.notaList.length)
          .sort((a, b) => (a.t.nombre || '').localeCompare(b.t.nombre || '', 'es'));
        return filas;
    },

    // ---------- Piezas gráficas del documento ----------
    rdCabecera: function(titulo, subtitulo) {
        return `<header class="rd-head">
            <img src="${document.querySelector('.company-logo') ? document.querySelector('.company-logo').getAttribute('src') : 'logo-empresa.png'}" alt="" class="rd-logo">
            <div class="rd-head-txt">
                <div class="rd-kicker">MYP Construcciones · Asistencia de obras</div>
                <h2>${esc(titulo)}</h2>
                <div class="rd-sub">${subtitulo}</div>
            </div>
        </header>`;
    },
    rdKpis: function(items) {
        return `<div class="rd-kpis rd-kpis-${items.length}">${items.map(k => `
            <div class="rd-kpi ${k.tono || ''}">
                <span class="rd-kpi-l">${k.label}</span>
                <span class="rd-kpi-v">${k.valor}</span>
                ${k.nota ? `<span class="rd-kpi-n">${k.nota}</span>` : ''}
            </div>`).join('')}</div>`;
    },
    rdTitulo: function(txt, extra) { return `<h3 class="rd-h3"><span>${txt}</span>${extra ? `<em>${extra}</em>` : ''}</h3>`; },
    rdVacio: function(txt) { return `<div class="rd-vacio">${txt}</div>`; },

    // Barras verticales por día del mes, apiladas por faena
    rdBarrasDias: function(mk, filtroObra, soloTrabajador) {
        const base = dayjs(mk + '-01'), n = base.daysInMonth();
        const asis = state.asistencia[mk] || {};
        const dias = [];
        let max = 1;
        for (let d = 1; d <= n; d++) {
            const f = base.date(d).format('YYYY-MM-DD');
            const seg = {};
            Object.keys(asis).forEach(tId => {
                if (soloTrabajador && tId !== soloTrabajador) return;
                const o = (asis[tId] || {})[f];
                if (!o || (filtroObra && o !== filtroObra)) return;
                seg[o] = (seg[o] || 0) + 1;
            });
            const tot = Object.values(seg).reduce((a, b) => a + b, 0);
            max = Math.max(max, tot);
            dias.push({ d, f, seg, tot, dom: base.date(d).day() === 0, fer: !!feriadoDe(f) });
        }
        return `<div class="rd-barras">${dias.map(x => `
            <div class="rd-bcol ${x.dom || x.fer ? 'rd-libre' : ''}">
                <span class="rd-bnum">${x.tot || ''}</span>
                <div class="rd-btrack">${Object.keys(x.seg).map(o => `<i style="height:${(100 * x.seg[o] / max).toFixed(1)}%;background:${this.colorHex(o)}"></i>`).join('')}</div>
                <span class="rd-bd ${x.d === 1 || x.d % 5 === 0 ? '' : 'rd-bd-x'}">${x.d}</span>
            </div>`).join('')}</div>`;
    },

    // Barras horizontales con etiqueta
    rdBarrasH: function(items, fmt) {
        const max = Math.max(1, ...items.map(i => i.valor));
        const total = items.reduce((a, i) => a + i.valor, 0) || 1;
        return `<div class="rd-hbars">${items.map(i => `
            <div class="rd-hrow">
                <div class="rd-hlab"><i style="background:${i.color}"></i><span>${esc(i.label)}</span></div>
                <div class="rd-htrack"><span style="width:${(100 * i.valor / max).toFixed(1)}%;background:${i.color}"></span></div>
                <div class="rd-hval">${fmt(i.valor)}<small>${Math.round(100 * i.valor / total)}%</small></div>
            </div>`).join('')}</div>`;
    },

    // Barra única segmentada (proporción por faena)
    rdStack: function(items) {
        const total = items.reduce((a, i) => a + i.valor, 0) || 1;
        return `<div class="rd-stack">${items.map(i => `<span style="width:${(100 * i.valor / total).toFixed(2)}%;background:${i.color}"></span>`).join('')}</div>`;
    },

    // Calendario mensual de un trabajador
    rdCalendario: function(mk, fila) {
        const base = dayjs(mk + '-01'), n = base.daysInMonth();
        const offset = (base.day() + 6) % 7;
        const adel = {};
        fila.adelList.forEach(a => { adel[a.f] = a.monto; });
        const notas = {};
        fila.notaList.forEach(a => { notas[a.f] = 1; });
        let cells = '';
        for (let i = 0; i < offset; i++) cells += '<div class="rd-cd rd-cd-vacio"></div>';
        for (let d = 1; d <= n; d++) {
            const f = base.date(d).format('YYYY-MM-DD');
            const o = fila.dias[f];
            const libre = base.date(d).day() === 0 || !!feriadoDe(f);
            cells += `<div class="rd-cd ${o ? 'rd-cd-on' : ''} ${libre ? 'rd-cd-libre' : ''}" ${o ? `style="background:${this.colorHex(o)}"` : ''}>
                <b>${d}</b>${adel[f] ? `<span class="rd-cd-ad">−${this.plataCorta(adel[f])}</span>` : ''}${notas[f] ? '<span class="rd-cd-nota"></span>' : ''}
            </div>`;
        }
        return `<div class="rd-cal">
            <div class="rd-cal-h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => `<span class="${i === 6 ? 'rd-rojo' : ''}">${x}</span>`).join('')}</div>
            <div class="rd-cal-g">${cells}</div>
        </div>`;
    },

    rdLeyenda: function(obraIds) {
        return `<div class="rd-ley">${obraIds.map(o => `<span><i style="background:${this.colorHex(o)}"></i>${esc(this.nombreObra(o))}</span>`).join('')}</div>`;
    },

    rdFirmas: function(etiquetas) {
        return `<div class="rd-firmas">${etiquetas.map(e => `<div class="rd-firma"><div class="rd-firma-l"></div><span>${e}</span></div>`).join('')}</div>`;
    },
    rdPie: function() {
        return `<footer class="rd-pie">Generado el ${dayjs().format('DD/MM/YYYY HH:mm')} · Asistencia de Obras ${APP_VERSION}</footer>`;
    },

    // ---------- Selector superior (trabajador / faena) ----------
    renderSelectorReporte: function(mk, filas) {
        const R = this.repEstado();
        const cont = document.getElementById('rep-selector');
        if (!cont) return;
        if (R.tipo === 'trabajador') {
            const conDatos = new Set(filas.map(f => f.t.id));
            let lista = state.trabajadores.filter(t => this.estaActivo(t) || conDatos.has(t.id))
                .sort((a, b) => (conDatos.has(b.id) - conDatos.has(a.id)) || (a.nombre || '').localeCompare(b.nombre || '', 'es'));
            cont.innerHTML = `<div class="strip rep-strip">
                <button type="button" class="strip-item ${R.trabajador === '__todos' ? 'activo' : ''}" data-id="__todos">
                    <span class="avatar" style="--av: var(--gray)"><i class="ph-bold ph-users-three"></i></span><span>Todos</span></button>
                ${lista.map(t => `<button type="button" class="strip-item ${t.id === R.trabajador ? 'activo' : ''} ${conDatos.has(t.id) ? '' : 'sin-datos'}" data-id="${esc(t.id)}">
                    ${this.avatarHTML(t)}<span>${esc(this.primerNombre(t.nombre))}</span></button>`).join('')}
            </div>`;
            cont.querySelectorAll('.strip-item').forEach(b => b.onclick = () => { R.trabajador = b.dataset.id; this.renderReporte(); });
        } else if (R.tipo === 'obra' || R.tipo === 'obra-historico') {
            const lista = state.obras.slice().sort((a, b) => (a.estado === 'Activa' ? 0 : 1) - (b.estado === 'Activa' ? 0 : 1));
            cont.innerHTML = `<div class="chips-scroll rep-chips">${lista.map(o => `<button type="button" class="chip-faena ${o.id === R.obra ? 'activo' : ''}" data-id="${esc(o.id)}" style="--obra-color:${this.colorObra(o.id)}"><i class="wf-dot"></i><span>${esc(o.nombre)}</span></button>`).join('')}</div>`;
            cont.querySelectorAll('.chip-faena').forEach(b => b.onclick = () => { R.obra = b.dataset.id; this.renderReporte(); });
        } else {
            cont.innerHTML = '';
        }
    },

    // ---------- Render principal ----------
    renderReporte: function() {
        const R = this.repEstado();
        const doc = document.getElementById('reporte-pdf-container');
        if (!doc) return;
        const mk = state.currentMesAsistencia.format('YYYY-MM');
        const mesTxt = state.currentMesAsistencia.format('MMMM YYYY');
        const mesCap = mesTxt.charAt(0).toUpperCase() + mesTxt.slice(1);
        const filas = this.datosMes(mk);

        const lbl = document.getElementById('mes-reporte-actual');
        if (lbl) lbl.innerText = mesCap;
        document.querySelectorAll('#seg-reporte button').forEach(b => b.classList.toggle('activo', b.dataset.tipo === R.tipo));
        const mesBar = document.getElementById('rep-mes-bar');
        if (mesBar) mesBar.style.display = R.tipo === 'obra-historico' ? 'none' : '';

        // Valores por defecto de los selectores
        if (R.tipo === 'trabajador' && (!R.trabajador || (R.trabajador !== '__todos' && !state.trabajadores.some(t => t.id === R.trabajador)))) {
            R.trabajador = filas.length ? filas[0].t.id : ((this.trabajadoresActivos()[0] || {}).id || '');
        }
        if ((R.tipo === 'obra' || R.tipo === 'obra-historico') && !state.obras.some(o => o.id === R.obra)) {
            const conDias = state.obras.map(o => ({ o, s: this.statsObra(o.id, mk) })).sort((a, b) => b.s.costo - a.s.costo);
            R.obra = conDias.length ? conDias[0].o.id : '';
        }
        this.renderSelectorReporte(mk, filas);

        let html = '';
        if (R.tipo === 'general') html = this.repGeneral(mk, mesCap, filas);
        else if (R.tipo === 'trabajador') html = this.repTrabajador(mk, mesCap, filas);
        else if (R.tipo === 'obra') html = this.repObra(mk, mesCap, filas);
        else html = this.repHistorico();
        doc.innerHTML = html;
    },

    repGeneral: function(mk, mesCap, filas) {
        const tot = filas.reduce((a, f) => ({ n: a.n + f.n, g: a.g + f.ganado, ad: a.ad + f.adelantos }), { n: 0, g: 0, ad: 0 });
        const porObra = {};
        filas.forEach(f => Object.keys(f.porObra).forEach(o => {
            porObra[o] = porObra[o] || { dias: 0, costo: 0 };
            porObra[o].dias += f.porObra[o];
            porObra[o].costo += f.porObra[o] * (f.t.sueldo || 0);
        }));
        const obrasOrden = Object.keys(porObra).sort((a, b) => porObra[b].costo - porObra[a].costo);
        const notas = [];
        filas.forEach(f => f.notaList.forEach(n => notas.push({ f: n.f, quien: f.t.nombre, txt: n.txt })));
        notas.sort((a, b) => a.f.localeCompare(b.f));

        let h = `<div class="rd-page">` + this.rdCabecera('Resumen del mes', mesCap);
        h += this.rdKpis([
            { label: 'Total a pagar', valor: this.plata(tot.g - tot.ad), tono: 'verde', nota: 'ganado menos adelantos' },
            { label: 'Ganado', valor: this.plata(tot.g) },
            { label: 'Adelantos', valor: this.plata(tot.ad), tono: 'rojo' },
            { label: 'Jornadas', valor: tot.n, nota: `${filas.filter(f => f.n).length} trabajadores` }
        ]);
        if (!filas.length) return h + this.rdVacio('No hay asistencia registrada en este mes.') + this.rdPie() + '</div>';

        h += this.rdTitulo('Jornadas por día', 'días-hombre') + this.rdBarrasDias(mk) + this.rdLeyenda(obrasOrden);
        h += this.rdTitulo('Mano de obra por faena', this.plata(tot.g));
        h += this.rdStack(obrasOrden.map(o => ({ valor: porObra[o].costo, color: this.colorHex(o) })));
        h += this.rdBarrasH(obrasOrden.map(o => ({ label: `${this.nombreObra(o)} · ${porObra[o].dias} d`, valor: porObra[o].costo, color: this.colorHex(o) })), v => this.plata(v));

        h += this.rdTitulo('Pago por trabajador');
        h += `<table class="rd-tabla">
            <thead><tr><th>Trabajador</th><th class="num">Días</th><th class="num">Valor día</th><th class="num">Ganado</th><th class="num">Adelantos</th><th class="num">A pagar</th></tr></thead>
            <tbody>${filas.map(f => `<tr>
                <td><span class="rd-persona"><span class="rd-av" style="background:${this.colorPersonaHex(f.t.id)}">${esc(this.iniciales(f.t.nombre))}</span><span><b>${esc(f.t.nombre)}</b><small>${esc(f.t.especialidad || '')}</small></span></span></td>
                <td class="num">${f.n}</td><td class="num">${this.plata(f.t.sueldo)}</td><td class="num">${this.plata(f.ganado)}</td>
                <td class="num rd-rojo">${f.adelantos ? '−' + this.plata(f.adelantos) : '—'}</td><td class="num"><b>${this.plata(f.pagar)}</b></td></tr>`).join('')}</tbody>
            <tfoot><tr><td>Total</td><td class="num">${tot.n}</td><td></td><td class="num">${this.plata(tot.g)}</td><td class="num rd-rojo">${tot.ad ? '−' + this.plata(tot.ad) : '—'}</td><td class="num">${this.plata(tot.g - tot.ad)}</td></tr></tfoot>
        </table>`;
        if (notas.length) {
            h += this.rdTitulo('Observaciones del mes');
            h += `<ul class="rd-notas">${notas.map(n => `<li><span>${dayjs(n.f).format('DD/MM')}</span><b>${esc(n.quien)}</b> ${esc(n.txt)}</li>`).join('')}</ul>`;
        }
        h += this.rdFirmas(['Supervisor', 'Administrador']) + this.rdPie() + '</div>';
        return h;
    },

    repTrabajador: function(mk, mesCap, filas) {
        const R = this.repEstado();
        if (R.trabajador === '__todos') {
            if (!filas.length) return `<div class="rd-page">${this.rdCabecera('Liquidaciones', mesCap)}${this.rdVacio('Nadie tiene registros este mes.')}</div>`;
            return filas.map((f, i) => this.repFichaTrabajador(mk, mesCap, f, i > 0)).join('');
        }
        const t = state.trabajadores.find(x => x.id === R.trabajador);
        if (!t) return `<div class="rd-page">${this.rdCabecera('Liquidación', mesCap)}${this.rdVacio('Elige un trabajador arriba.')}</div>`;
        const fila = filas.find(f => f.t.id === t.id) || { t, dias: {}, n: 0, porObra: {}, adelList: [], notaList: [], ganado: 0, adelantos: 0, pagar: 0 };
        return this.repFichaTrabajador(mk, mesCap, fila, false);
    },

    colorPersonaHex: function(id) {
        const pal = ['#007AFF', '#FF9500', '#34C759', '#AF52DE', '#FF2D55', '#5856D6', '#30B0C7', '#A2845E', '#FF3B30'];
        let h = 0;
        String(id || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
        return pal[h % pal.length];
    },

    repFichaTrabajador: function(mk, mesCap, f, salto) {
        const t = f.t;
        const obras = Object.keys(f.porObra).sort((a, b) => f.porObra[b] - f.porObra[a]);
        let h = `<div class="rd-page ${salto ? 'rd-salto' : ''}">` + this.rdCabecera('Liquidación mensual', mesCap);
        h += `<div class="rd-quien">
            <span class="rd-av rd-av-lg" style="background:${this.colorPersonaHex(t.id)}">${esc(this.iniciales(t.nombre))}</span>
            <div><b>${esc(t.nombre)}</b><span>${[t.rut, t.especialidad, this.plata(t.sueldo) + ' por día'].filter(Boolean).map(esc).join(' · ')}</span></div>
        </div>`;
        h += this.rdKpis([
            { label: 'Días trabajados', valor: f.n },
            { label: 'Ganado', valor: this.plata(f.ganado), nota: `${f.n} × ${this.plata(t.sueldo)}` },
            { label: 'Adelantos', valor: this.plata(f.adelantos), tono: 'rojo', nota: `${f.adelList.length} ${f.adelList.length === 1 ? 'adelanto' : 'adelantos'}` },
            { label: 'A pagar', valor: this.plata(f.pagar), tono: 'verde' }
        ]);
        h += `<div class="rd-dos">
            <div>${this.rdTitulo('Calendario')}${this.rdCalendario(mk, f)}${obras.length ? this.rdLeyenda(obras) : ''}</div>
            <div>
                ${this.rdTitulo('Días por faena')}
                ${obras.length ? this.rdBarrasH(obras.map(o => ({ label: this.nombreObra(o), valor: f.porObra[o], color: this.colorHex(o) })), v => v + ' d') : this.rdVacio('Sin días trabajados.')}
                ${this.rdTitulo('Adelantos')}
                ${f.adelList.length ? `<table class="rd-tabla rd-tabla-sm"><tbody>${f.adelList.map(a => `<tr><td>${dayjs(a.f).format('ddd DD/MM')}</td><td class="num rd-rojo">−${this.plata(a.monto)}</td></tr>`).join('')}</tbody>
                    <tfoot><tr><td>Total</td><td class="num rd-rojo">−${this.plata(f.adelantos)}</td></tr></tfoot></table>` : this.rdVacio('Sin adelantos.')}
            </div>
        </div>`;
        if (f.notaList.length) {
            h += this.rdTitulo('Observaciones');
            h += `<ul class="rd-notas">${f.notaList.map(n => `<li><span>${dayjs(n.f).format('DD/MM')}</span>${esc(n.txt)}</li>`).join('')}</ul>`;
        }
        h += `<div class="rd-total-final"><span>Total a pagar</span><b>${this.plata(f.pagar)}</b></div>`;
        h += this.rdFirmas(['Recibí conforme · ' + esc(t.nombre), 'Empleador']) + this.rdPie() + '</div>';
        return h;
    },

    repObra: function(mk, mesCap, filas) {
        const R = this.repEstado();
        const o = state.obras.find(x => x.id === R.obra);
        if (!o) return `<div class="rd-page">${this.rdCabecera('Detalle de faena', mesCap)}${this.rdVacio('Crea o elige una faena arriba.')}</div>`;
        const color = this.colorHex(o.id);
        const gente = filas.filter(f => f.porObra[o.id]).map(f => ({ f, d: f.porObra[o.id], costo: f.porObra[o.id] * (f.t.sueldo || 0) }))
            .sort((a, b) => b.costo - a.costo);
        const dias = gente.reduce((a, g) => a + g.d, 0), costo = gente.reduce((a, g) => a + g.costo, 0);
        const base = dayjs(mk + '-01'), n = base.daysInMonth();
        const diasActivos = new Set();
        gente.forEach(g => Object.keys(g.f.dias).forEach(fe => { if (g.f.dias[fe] === o.id) diasActivos.add(fe); }));

        let h = `<div class="rd-page">` + this.rdCabecera(o.nombre, `${esc(o.direccion || '')}${o.direccion ? ' · ' : ''}${mesCap} · ${o.estado}`);
        h += `<div class="rd-banda" style="background:${color}"></div>`;
        h += this.rdKpis([
            { label: 'Mano de obra', valor: this.plata(costo), tono: 'verde' },
            { label: 'Jornadas', valor: dias, nota: 'días-hombre' },
            { label: 'Personas', valor: gente.length },
            { label: 'Días con faena', valor: diasActivos.size, nota: dias && diasActivos.size ? `${(dias / diasActivos.size).toLocaleString('es-CL', { maximumFractionDigits: 1 })} personas/día` : '' }
        ]);
        if (!gente.length) return h + this.rdVacio('Nadie trabajó en esta faena este mes.') + this.rdPie() + '</div>';
        h += this.rdTitulo('Personas por día') + this.rdBarrasDias(mk, o.id);

        // Tarja: trabajador × día
        let cab = '';
        for (let d = 1; d <= n; d++) cab += `<th class="${base.date(d).day() === 0 ? 'rd-rojo' : ''}">${d}</th>`;
        h += this.rdTitulo('Tarja de asistencia', '● en esta faena · ○ en otra faena');
        h += `<div class="rd-tarja-wrap"><table class="rd-tarja"><thead><tr><th class="rd-tarja-n"></th>${cab}<th>Σ</th></tr></thead><tbody>
            ${gente.map(g => {
                let c = '';
                for (let d = 1; d <= n; d++) {
                    const fe = base.date(d).format('YYYY-MM-DD');
                    const v = g.f.dias[fe];
                    c += `<td>${v === o.id ? `<i style="background:${color}"></i>` : (v ? '<i class="otra"></i>' : '')}</td>`;
                }
                return `<tr><td class="rd-tarja-n">${esc(g.f.t.nombre)}</td>${c}<td class="num"><b>${g.d}</b></td></tr>`;
            }).join('')}
        </tbody></table></div>`;

        h += this.rdTitulo('Costo por trabajador');
        h += `<table class="rd-tabla"><thead><tr><th>Trabajador</th><th class="num">Días</th><th class="num">Valor día</th><th class="num">Costo</th></tr></thead>
            <tbody>${gente.map(g => `<tr><td><b>${esc(g.f.t.nombre)}</b> <small class="rd-gris">${esc(g.f.t.especialidad || '')}</small></td><td class="num">${g.d}</td><td class="num">${this.plata(g.f.t.sueldo)}</td><td class="num"><b>${this.plata(g.costo)}</b></td></tr>`).join('')}</tbody>
            <tfoot><tr><td>Total</td><td class="num">${dias}</td><td></td><td class="num">${this.plata(costo)}</td></tr></tfoot></table>`;
        h += this.rdFirmas(['Jefe de obra', 'Administrador']) + this.rdPie() + '</div>';
        return h;
    },

    repHistorico: function() {
        const R = this.repEstado();
        const o = state.obras.find(x => x.id === R.obra);
        if (!o) return `<div class="rd-page">${this.rdCabecera('Histórico de faena', 'Todos los meses')}${this.rdVacio('Crea o elige una faena arriba.')}</div>`;
        const color = this.colorHex(o.id);
        const meses = Object.keys(state.asistencia).sort();
        const porMes = [], porT = {};
        meses.forEach(mk => {
            let dias = 0, costo = 0;
            const gente = new Set();
            Object.keys(state.asistencia[mk] || {}).forEach(tId => {
                const t = state.trabajadores.find(x => x.id === tId) || { nombre: 'Trabajador eliminado', sueldo: 0 };
                Object.values(state.asistencia[mk][tId] || {}).forEach(v => {
                    if (v !== o.id) return;
                    dias++; costo += t.sueldo || 0; gente.add(tId);
                    porT[tId] = porT[tId] || { t, d: 0, costo: 0 };
                    porT[tId].d++; porT[tId].costo += t.sueldo || 0;
                });
            });
            if (dias) porMes.push({ mk, dias, costo, personas: gente.size });
        });
        const totD = porMes.reduce((a, m) => a + m.dias, 0), totC = porMes.reduce((a, m) => a + m.costo, 0);
        const rango = porMes.length ? `${dayjs(porMes[0].mk + '-01').format('MMM YYYY')} – ${dayjs(porMes[porMes.length - 1].mk + '-01').format('MMM YYYY')}` : 'Sin registros';

        let h = `<div class="rd-page">` + this.rdCabecera(o.nombre, `Histórico · ${rango}`);
        h += `<div class="rd-banda" style="background:${color}"></div>`;
        h += this.rdKpis([
            { label: 'Costo total', valor: this.plata(totC), tono: 'verde' },
            { label: 'Jornadas', valor: totD },
            { label: 'Meses', valor: porMes.length },
            { label: 'Personas', valor: Object.keys(porT).length }
        ]);
        if (!porMes.length) return h + this.rdVacio('Esta faena aún no tiene días registrados.') + this.rdPie() + '</div>';
        const maxC = Math.max(1, ...porMes.map(m => m.costo));
        h += this.rdTitulo('Costo de mano de obra por mes');
        h += `<div class="rd-barras rd-barras-mes">${porMes.map(m => `
            <div class="rd-bcol"><span class="rd-bnum">${this.plataCorta(m.costo)}</span>
                <div class="rd-btrack"><i style="height:${(100 * m.costo / maxC).toFixed(1)}%;background:${color}"></i></div>
                <span class="rd-bd">${dayjs(m.mk + '-01').format('MMM YY')}</span></div>`).join('')}</div>`;
        h += this.rdTitulo('Detalle por mes');
        h += `<table class="rd-tabla"><thead><tr><th>Mes</th><th class="num">Jornadas</th><th class="num">Personas</th><th class="num">Costo</th></tr></thead>
            <tbody>${porMes.map(m => `<tr><td class="rd-cap">${dayjs(m.mk + '-01').format('MMMM YYYY')}</td><td class="num">${m.dias}</td><td class="num">${m.personas}</td><td class="num"><b>${this.plata(m.costo)}</b></td></tr>`).join('')}</tbody>
            <tfoot><tr><td>Total</td><td class="num">${totD}</td><td></td><td class="num">${this.plata(totC)}</td></tr></tfoot></table>`;
        const lista = Object.values(porT).sort((a, b) => b.costo - a.costo);
        h += this.rdTitulo('Quiénes trabajaron');
        h += this.rdBarrasH(lista.map(x => ({ label: `${x.t.nombre} · ${x.d} d`, valor: x.costo, color })), v => this.plata(v));
        h += this.rdPie() + '</div>';
        return h;
    },

    // ---------- Exportar / compartir ----------
    nombreArchivoReporte: function() {
        const R = this.repEstado();
        const mes = state.currentMesAsistencia.format('MM_YYYY');
        const limpio = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
        if (R.tipo === 'trabajador') {
            if (R.trabajador === '__todos') return `Liquidaciones_${mes}.pdf`;
            const t = state.trabajadores.find(x => x.id === R.trabajador);
            return `Liquidacion_${limpio(t && t.nombre)}_${mes}.pdf`;
        }
        if (R.tipo === 'obra') return `Faena_${limpio(this.nombreObra(R.obra))}_${mes}.pdf`;
        if (R.tipo === 'obra-historico') return `Historico_${limpio(this.nombreObra(R.obra))}.pdf`;
        return `Resumen_${mes}.pdf`;
    },

    // Genera el PDF a partir del HTML del documento: html2pdf lo maqueta en su propio
    // contenedor del ancho de la hoja A4 (usar el elemento visible lo dejaba corrido).
    pdfWorker: function() {
        const el = document.getElementById('reporte-pdf-container');
        const html = `<div class="rdoc modo-pdf">${el.innerHTML}</div>`;
        const opt = {
            margin: [8, 8, 10, 8],
            filename: this.nombreArchivoReporte(),
            image: { type: 'jpeg', quality: 0.96 },
            html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: { mode: ['css'], before: '.rd-salto', avoid: ['.rd-kpi', '.rd-hrow', 'tr', '.rd-cal', '.rd-firmas', '.rd-total-final', '.rd-barras'] }
        };
        return { w: html2pdf().set(opt).from(html), quitar: () => {} };
    },

    exportarPDF: function() {
        if (typeof html2pdf === 'undefined') { this.toast('No se pudo cargar el generador de PDF. Revisa tu conexión.'); return; }
        this.toast('Generando PDF…');
        const { w, quitar } = this.pdfWorker();
        w.save().then(quitar, (e) => { quitar(); console.error(e); this.toast('No se pudo generar el PDF.'); });
    },

    // En el celular abre el menú de compartir (WhatsApp, correo…) con el PDF adjunto
    compartirReporte: function() {
        if (typeof html2pdf === 'undefined') { this.toast('No se pudo cargar el generador de PDF. Revisa tu conexión.'); return; }
        const nombre = this.nombreArchivoReporte();
        this.toast('Preparando PDF…');
        const { w, quitar } = this.pdfWorker();
        w.outputPdf('blob').then(blob => {
            quitar();
            const archivo = new File([blob], nombre, { type: 'application/pdf' });
            if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
                return navigator.share({ files: [archivo], title: nombre.replace(/_/g, ' ').replace('.pdf', '') }).catch(() => {});
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = nombre;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 3000);
            this.toast('PDF descargado.');
        }, (e) => { quitar(); console.error(e); this.toast('No se pudo generar el PDF.'); });
    },

    // --- Helpers Globales ---
    // Documento completo, con el mismo esquema de siempre
    docCompleto: function() {
        return {
            trabajadores: state.trabajadores,
            obras: state.obras,
            asistencia: state.asistencia,
            adelantos: state.adelantos,
            notas: state.notas,
            feriados: state.feriados
        };
    },

    // Guarda UN campo del documento (trabajadores, obras, asistencia, adelantos, notas o feriados).
    // Antes se reescribía el documento completo en cada guardado, lo que podía pisar cambios
    // hechos al mismo tiempo desde otro dispositivo en los demás campos.
    guardarDatos: function(key, data) {
        localStorage.setItem(key, JSON.stringify(data));

        if (db && syncBloqueada) {
            localStorage.setItem('sync_pendiente', '1'); // queda solo local hasta resolver
        } else if (db) {
            const ref = db.collection('appData').doc('estado');
            ref.update({ [key]: data }).catch(err => {
                // Si el documento aún no existe (primera vez) se crea completo, como antes
                console.warn('update() falló, se guarda el documento completo:', err);
                return ref.set(this.docCompleto());
            }).catch(err => this.falloGuardado(err));
        }

        if(key === 'trabajadores' || key === 'asistencia' || key === 'adelantos') {
            this.updateDashboard();
        }
    },

    // Guarda solo los días modificados. cambios = [[campo, mesKey, trabajadorId, fecha, valor|null], ...]
    // (valor null = borrar ese día). El state ya debe estar actualizado antes de llamar.
    // Así dos personas ingresando asistencia a la vez no se pisan entre sí.
    guardarCambios: function(cambios) {
        if (!cambios || !cambios.length) return;
        const campos = Array.from(new Set(cambios.map(c => c[0])));
        campos.forEach(c => localStorage.setItem(c, JSON.stringify(state[c])));

        if (db && syncBloqueada) {
            localStorage.setItem('sync_pendiente', '1'); // queda solo local hasta resolver
        } else if (db) {
            const ref = db.collection('appData').doc('estado');
            let promesa;
            try {
                if (cambios.length > 150) {
                    // Ingresos muy grandes: se guarda el campo completo
                    const obj = {};
                    campos.forEach(c => { obj[c] = state[c]; });
                    promesa = ref.update(obj);
                } else {
                    const args = [];
                    cambios.forEach(([campo, mesKey, tId, fecha, valor]) => {
                        args.push(new firebase.firestore.FieldPath(campo, mesKey, tId, fecha));
                        args.push(valor === null || valor === undefined ? firebase.firestore.FieldValue.delete() : valor);
                    });
                    promesa = ref.update.apply(ref, args);
                }
            } catch (e) {
                promesa = Promise.reject(e);
            }
            promesa.catch(err => {
                console.warn('Guardado parcial falló, se guarda el documento completo:', err);
                return ref.set(this.docCompleto());
            }).catch(err => this.falloGuardado(err));
        }
        this.updateDashboard();
    },

    updateSelects: function() {
        const selectTrabajador = document.getElementById('select-trabajador-asistencia');
        const valActualT = selectTrabajador.value;
        selectTrabajador.innerHTML = '<option value="">Seleccione un trabajador...</option>';
        this.trabajadoresActivos().forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.innerText = t.nombre;
            selectTrabajador.appendChild(opt);
        });
        const off = state.trabajadores.filter(t => !this.estaActivo(t));
        if (off.length) {
            const g = document.createElement('optgroup');
            g.label = 'Apagados';
            off.forEach(t => { const opt = document.createElement('option'); opt.value = t.id; opt.innerText = t.nombre; g.appendChild(opt); });
            selectTrabajador.appendChild(g);
        }
        if(valActualT) selectTrabajador.value = valActualT;
        this.renderStrip();

        const selectObra = document.getElementById('select-obra-dia');
        selectObra.innerHTML = '<option value="">(Sin faena / no trabajó)</option>';
        state.obras.filter(o => o.estado === 'Activa').forEach(o => {
            const opt = document.createElement('option');
            opt.value = o.id;
            opt.innerText = o.nombre;
            selectObra.appendChild(opt);
        });
        this.renderPincelBar();
    },

    // --- Asistencia y Calendario ---
    cambiarMesAsistencia: function(delta) {
        state.currentMesAsistencia = state.currentMesAsistencia.add(delta, 'month');
        this.renderCalendario();
        this.updateDashboard();
        this.renderReporte();
    },

    irMesActual: function() {
        state.currentMesAsistencia = dayjs();
        this.renderCalendario();
        this.updateDashboard();
        this.renderReporte();
    },

    renderMiniCalendario: function(containerId, mesTarget) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        
        const wrapper = document.createElement('div');
        wrapper.className = 'mini-calendar';
        
        const mesTexto = mesTarget.format('MMMM YYYY').toUpperCase();
        wrapper.innerHTML = `
            <div class="mini-cal-title">${mesTexto}</div>
            <div class="mini-cal-header">
                <div>LUN</div><div>MAR</div><div>MIE</div><div>JUE</div><div>VIE</div><div>SAB</div><div>DOM</div>
            </div>
        `;
        
        const grid = document.createElement('div');
        grid.className = 'mini-cal-grid';
        
        const inicioMes = mesTarget.startOf('month');
        const diasEnMes = mesTarget.endOf('month').date();
        
        let diaSemanaInicio = inicioMes.day();
        diaSemanaInicio = diaSemanaInicio === 0 ? 7 : diaSemanaInicio;
        
        for (let i = 1; i < diaSemanaInicio; i++) {
            grid.innerHTML += '<div></div>';
        }
        
        for (let i = 1; i <= diasEnMes; i++) {
            const esDomingo = mesTarget.date(i).day() === 0;
            const esFeriado = feriadoDe(mesTarget.date(i).format('YYYY-MM-DD'));
            let classList = '';
            if (esDomingo || esFeriado) classList = 'class="sunday"';
            
            grid.innerHTML += `<div ${classList}>${i}</div>`;
        }
        
        wrapper.appendChild(grid);
        container.appendChild(wrapper);
    },

    renderCalendario: function() {
        const mesTxt = state.currentMesAsistencia.format('MMMM');
        document.getElementById('mes-actual-year').innerText = state.currentMesAsistencia.format('YYYY');
        document.getElementById('mes-actual-month').innerText = mesTxt;

        // Mini calendarios
        const prevMes = state.currentMesAsistencia.subtract(1, 'month');
        const nextMes = state.currentMesAsistencia.add(1, 'month');
        this.renderMiniCalendario('mini-calendar-prev', prevMes);
        this.renderMiniCalendario('mini-calendar-next', nextMes);

        const trabajadorId = document.getElementById('select-trabajador-asistencia').value;
        const grid = document.getElementById('calendar-grid');
        const nombreTitulo = document.getElementById('nombre-trabajador-calendario');
        grid.innerHTML = '';
        this.prepararGestosCalendario(grid);

        const pincelActivo = this.pincelValido();
        grid.classList.toggle('modo-rapido', !!pincelActivo);

        if (trabajadorId) {
            const trabajador = state.trabajadores.find(t => t.id === trabajadorId);
            nombreTitulo.innerText = trabajador ? trabajador.nombre : '';
        } else {
            nombreTitulo.innerText = '';
        }

        const inicioMes = state.currentMesAsistencia.startOf('month');
        const finMes = state.currentMesAsistencia.endOf('month');
        const diasEnMes = finMes.date();
        const hoyStr = dayjs().format('YYYY-MM-DD');

        // Calcular espacios vacíos al principio (Lunes = 1, Domingo = 0 -> 7)
        let diaSemanaInicio = inicioMes.day();
        diaSemanaInicio = diaSemanaInicio === 0 ? 7 : diaSemanaInicio;

        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const asisT = (state.asistencia[mesKey] || {})[trabajadorId] || {};
        const adelT = (state.adelantos[mesKey] || {})[trabajadorId] || {};
        const notasT = (state.notas[mesKey] || {})[trabajadorId] || {};

        let weekCounter = 0;
        let diasTrabajados = 0;
        let colCounter = 7; // fuerza la primera fila

        const nuevaSemana = () => {
            weekCounter++;
            const weekCell = document.createElement('div');
            weekCell.className = 'week-num-cell';
            weekCell.innerText = weekCounter;
            weekCell.dataset.semana = weekCounter;
            weekCell.title = 'Ingreso rápido: llenar Lun a Vie de esta semana';
            weekCell.onclick = () => this.aplicarSemana(parseInt(weekCell.dataset.semana));
            grid.appendChild(weekCell);
            colCounter = 0;
        };

        nuevaSemana();
        for (let i = 1; i < diaSemanaInicio; i++) {
            const emptyCell = document.createElement('div');
            emptyCell.className = 'day-cell empty';
            grid.appendChild(emptyCell);
            colCounter++;
        }

        for (let i = 1; i <= diasEnMes; i++) {
            if (colCounter === 7) nuevaSemana();

            const fecha = inicioMes.date(i);
            const fechaStr = fecha.format('YYYY-MM-DD');
            const esDomingo = fecha.day() === 0;
            const esFeriado = feriadoDe(fechaStr);

            const cell = document.createElement('div');
            cell.className = 'day-cell';
            cell.dataset.fecha = fechaStr;
            cell.dataset.semana = weekCounter;
            if (esDomingo) cell.classList.add('sunday');
            if (fechaStr === hoyStr) cell.classList.add('hoy');
            if (esFeriado) {
                cell.classList.add('feriado');
                cell.title = esFeriado;
            }

            let html = `<span class="day-number">${i}</span>`;
            if (esFeriado) html += `<div class="feriado-text">${esc(esFeriado)}</div>`;

            if (trabajadorId) {
                // Asistencia
                if (asisT[fechaStr]) {
                    cell.classList.add('asistio');
                    const obraId = asisT[fechaStr];
                    const obra = state.obras.find(o => o.id === obraId);
                    const color = this.colorObra(obraId);
                    cell.style.setProperty('--obra-color', color);
                    html += `<div class="day-obra">${obra ? esc(obra.nombre) : 'Obra Desconocida'}</div>`;
                    diasTrabajados++;
                }

                // Adelanto
                if (adelT[fechaStr]) {
                    cell.classList.add('adelanto-dia-cell');
                    html += `<div class="day-adelanto-badge">-$${(adelT[fechaStr].monto || 0).toLocaleString('es-CL')}</div>`;
                }

                // Nota / Observación
                if (notasT[fechaStr]) {
                    html += `<div class="day-nota-icon" title="${esc(notasT[fechaStr])}"><i class="ph-fill ph-chat-text"></i></div>`;
                }
            }
            cell.innerHTML = html;

            // Toque: en modo rápido marca/desmarca el día; en modo detalle abre la ficha del día
            cell.onclick = () => {
                if (Date.now() - ultimoArrastre < 400) return; // este click viene de soltar un arrastre
                this.tocarDia(fechaStr);
            };

            grid.appendChild(cell);
            colCounter++;
        }

        while (colCounter < 7) {
            const emptyCell = document.createElement('div');
            emptyCell.className = 'day-cell empty';
            grid.appendChild(emptyCell);
            colCounter++;
        }

        // Calcular pago acumulado
        let pagoTotal = 0;
        let adelanto = 0;
        if (trabajadorId) {
            const t = state.trabajadores.find(x => x.id === trabajadorId);
            if (t) pagoTotal = diasTrabajados * t.sueldo;
            for (const f in adelT) adelanto += (adelT[f].monto || 0);
        }
        document.getElementById('pago-acumulado-mes').innerText = formatoMoneda.format(pagoTotal);
        document.getElementById('adelanto-mes-texto').innerText = `-$${adelanto.toLocaleString('es-CL')}`;
        document.getElementById('pago-final-mes').innerText = formatoMoneda.format(Math.max(0, pagoTotal - adelanto));
        const diasEl = document.getElementById('dias-trabajados-mes');
        if (diasEl) diasEl.innerText = trabajadorId ? `${diasTrabajados} ${diasTrabajados === 1 ? 'día' : 'días'}` : '';

        this.actualizarAyudaPincel();
    },

    // ================= INGRESO RÁPIDO =================
    // Se elige una obra en la barra (el "pincel") y cada toque en el calendario marca el día.
    // Solo escribe en state.asistencia con el mismo esquema de siempre:
    // asistencia["YYYY-MM"][trabajadorId]["YYYY-MM-DD"] = obraId

    colorObra: function(obraId) {
        const idx = state.obras.findIndex(o => o.id === obraId);
        return idx === -1 ? '#94a3b8' : COLORES_OBRA[idx % COLORES_OBRA.length];
    },

    // Devuelve el pincel actual solo si sigue siendo válido (obra activa o borrador)
    pincelValido: function() {
        if (state.pincel === PINCEL_BORRAR) return PINCEL_BORRAR;
        if (state.pincel && state.obras.some(o => o.id === state.pincel && o.estado === 'Activa')) return state.pincel;
        return '';
    },

    seleccionarPincel: function(valor) {
        state.pincel = valor || '';
        try { localStorage.setItem('ui_pincel', state.pincel); } catch (e) {}
        this.renderPincelBar();
        const grid = document.getElementById('calendar-grid');
        if (grid) grid.classList.toggle('modo-rapido', !!this.pincelValido());
        this.actualizarAyudaPincel();
    },

    renderPincelBar: function() {
        const bar = document.getElementById('pincel-chips');
        if (!bar) return;
        const actual = this.pincelValido();
        const activas = state.obras.filter(o => o.estado === 'Activa');

        let html = `<button type="button" class="pincel-chip ${actual === '' ? 'activo' : ''}" data-pincel="">
                        <i class="ph ph-note-pencil"></i><span>Detalle</span>
                    </button>`;
        activas.forEach(o => {
            html += `<button type="button" class="pincel-chip ${actual === o.id ? 'activo' : ''}" data-pincel="${esc(o.id)}" style="--obra-color:${this.colorObra(o.id)}">
                        <span class="pincel-dot"></span><span>${esc(o.nombre)}</span>
                     </button>`;
        });
        html += `<button type="button" class="pincel-chip pincel-borrar ${actual === PINCEL_BORRAR ? 'activo' : ''}" data-pincel="${PINCEL_BORRAR}">
                    <i class="ph ph-eraser"></i><span>Quitar</span>
                 </button>`;
        bar.innerHTML = html;
        bar.querySelectorAll('.pincel-chip').forEach(btn => {
            btn.onclick = () => this.seleccionarPincel(btn.dataset.pincel);
        });

        const acciones = document.getElementById('pincel-acciones');
        if (acciones) acciones.style.display = (actual && actual !== PINCEL_BORRAR) ? 'flex' : 'none';
    },

    actualizarAyudaPincel: function(textoTemporal) {
        const el = document.getElementById('pincel-ayuda');
        if (!el) return;
        if (textoTemporal) { el.innerText = textoTemporal; el.classList.add('destacado'); return; }
        el.classList.remove('destacado');
        const actual = this.pincelValido();
        if (!actual) {
            el.innerText = 'Elige una faena y toca los días para marcarlos. En "Detalle", al tocar un día se abre su ficha (adelanto y nota).';
        } else if (actual === PINCEL_BORRAR) {
            el.innerText = 'Toca un día (o arrastra un rango) para quitar la asistencia. Adelantos y notas no se borran.';
        } else {
            el.innerText = 'Toca un día para marcarlo. Mantén presionado y arrastra para un rango. Toca el N° de semana para llenar Lun a Vie.';
        }
    },

    // ¿Se puede editar ya? Evita pisar la nube con datos locales viejos antes del primer sync.
    puedeEditar: function() {
        const trabajadorId = document.getElementById('select-trabajador-asistencia').value;
        if (!trabajadorId) {
            this.toast('Primero selecciona un trabajador.');
            return null;
        }
        if (db && !cloudReady && Date.now() - inicioApp < 5000) {
            this.toast('Sincronizando datos… intenta de nuevo en un segundo.');
            return null;
        }
        return trabajadorId;
    },

    tocarDia: function(fechaStr) {
        const trabajadorId = this.puedeEditar();
        if (!trabajadorId) return;
        const pincel = this.pincelValido();
        const mesKey = fechaStr.slice(0, 7);

        if (!pincel) {
            this.abrirModalAsistenciaDia(fechaStr, mesKey, trabajadorId);
            return;
        }
        const actual = ((state.asistencia[mesKey] || {})[trabajadorId] || {})[fechaStr];
        if (pincel === PINCEL_BORRAR) {
            if (!actual) { this.toast('Ese día no tiene asistencia.'); return; }
            this.aplicarDias(trabajadorId, [fechaStr], null);
        } else {
            // Mismo día y misma obra = desmarcar
            this.aplicarDias(trabajadorId, [fechaStr], actual === pincel ? null : pincel);
        }
    },

    // Días hábiles entre dos fechas: omite domingos y feriados intermedios (los extremos siempre se incluyen)
    diasDeRango: function(desde, hasta) {
        if (desde > hasta) { const t = desde; desde = hasta; hasta = t; }
        const out = [];
        let d = dayjs(desde);
        const fin = dayjs(hasta);
        let guard = 0;
        while ((d.isBefore(fin) || d.isSame(fin, 'day')) && guard++ < 400) {
            const f = d.format('YYYY-MM-DD');
            const extremo = f === desde || f === hasta;
            if (extremo || (d.day() !== 0 && !feriadoDe(f))) out.push(f);
            d = d.add(1, 'day');
        }
        return out;
    },

    aplicarSemana: function(numSemana) {
        const pincel = this.pincelValido();
        if (!pincel) { this.toast('Elige una obra arriba para llenar la semana completa.'); return; }
        const trabajadorId = this.puedeEditar();
        if (!trabajadorId) return;
        const celdas = Array.from(document.querySelectorAll(`#calendar-grid .day-cell[data-semana="${numSemana}"]`));
        let fechas = celdas.map(c => c.dataset.fecha);
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const asisT = (state.asistencia[mesKey] || {})[trabajadorId] || {};

        if (pincel === PINCEL_BORRAR) {
            fechas = fechas.filter(f => asisT[f]);
            if (!fechas.length) { this.toast('Esa semana no tiene asistencia.'); return; }
            this.aplicarDias(trabajadorId, fechas, null);
        } else {
            // Lun a Vie, sin feriados, y solo los días que estén vacíos
            fechas = fechas.filter(f => { const dow = dayjs(f).day(); return dow >= 1 && dow <= 5 && !feriadoDe(f) && !asisT[f]; });
            if (!fechas.length) { this.toast('La semana ya está completa (Lun a Vie).'); return; }
            this.aplicarDias(trabajadorId, fechas, pincel);
        }
    },

    // Llena los días vacíos del mes visible: hastaDia = 5 (Lun a Vie) o 6 (Lun a Sáb)
    aplicarMes: function(hastaDia) {
        const pincel = this.pincelValido();
        if (!pincel || pincel === PINCEL_BORRAR) return;
        const trabajadorId = this.puedeEditar();
        if (!trabajadorId) return;
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const asisT = (state.asistencia[mesKey] || {})[trabajadorId] || {};
        const fechas = Array.from(document.querySelectorAll('#calendar-grid .day-cell[data-fecha]'))
            .map(c => c.dataset.fecha)
            .filter(f => { const dow = dayjs(f).day(); return dow >= 1 && dow <= hastaDia && !feriadoDe(f) && !asisT[f]; });
        if (!fechas.length) { this.toast('No quedan días vacíos por llenar en este mes.'); return; }
        this.aplicarDias(trabajadorId, fechas, pincel);
    },

    // Núcleo del ingreso rápido: asigna (o quita si obraId es null) una lista de fechas y permite deshacer
    aplicarDias: function(trabajadorId, fechas, obraId) {
        if (!fechas || !fechas.length) return;
        const previo = {};
        fechas.forEach(f => {
            const mk = f.slice(0, 7);
            previo[f] = ((state.asistencia[mk] || {})[trabajadorId] || {})[f] || null;
            if (obraId) {
                if (!state.asistencia[mk]) state.asistencia[mk] = {};
                if (!state.asistencia[mk][trabajadorId]) state.asistencia[mk][trabajadorId] = {};
                state.asistencia[mk][trabajadorId][f] = obraId;
            } else if (state.asistencia[mk] && state.asistencia[mk][trabajadorId]) {
                delete state.asistencia[mk][trabajadorId][f];
            }
        });
        this.guardarCambios(fechas.map(f => ['asistencia', f.slice(0, 7), trabajadorId, f, obraId || null]));
        this.renderCalendario();

        const n = fechas.length;
        const obra = obraId ? state.obras.find(o => o.id === obraId) : null;
        const txtDias = n === 1 ? `Día ${parseInt(fechas[0].slice(8))}` : `${n} días`;
        const msg = obraId ? `${txtDias} → ${obra ? obra.nombre : 'obra'}` : `${txtDias}: asistencia quitada`;
        this.toast(msg, () => {
            Object.keys(previo).forEach(f => {
                const mk = f.slice(0, 7);
                if (previo[f]) {
                    if (!state.asistencia[mk]) state.asistencia[mk] = {};
                    if (!state.asistencia[mk][trabajadorId]) state.asistencia[mk][trabajadorId] = {};
                    state.asistencia[mk][trabajadorId][f] = previo[f];
                } else if (state.asistencia[mk] && state.asistencia[mk][trabajadorId]) {
                    delete state.asistencia[mk][trabajadorId][f];
                }
            });
            this.guardarCambios(Object.keys(previo).map(f => ['asistencia', f.slice(0, 7), trabajadorId, f, previo[f]]));
            this.renderCalendario();
            this.toast('Cambio deshecho.');
        });
    },

    // --- Arrastre para marcar rangos (mouse en PC; mantener presionado y arrastrar en celular) ---
    prepararGestosCalendario: function(grid) {
        if (grid.dataset.gestos) return;
        grid.dataset.gestos = '1';
        const self = this;
        const celdaEn = (x, y) => {
            // elementsFromPoint: así el aviso inferior (toast) no tapa los días que quedan debajo
            const els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
            for (const el of els) {
                const c = el && el.closest ? el.closest('.day-cell[data-fecha]') : null;
                if (c && grid.contains(c)) return c;
            }
            return null;
        };
        const pintarPreview = () => {
            grid.querySelectorAll('.rango-preview').forEach(c => c.classList.remove('rango-preview'));
            if (!arrastre || !arrastre.activo) return;
            const fechas = self.diasDeRango(arrastre.inicio, arrastre.fin);
            fechas.forEach(f => {
                const c = grid.querySelector(`.day-cell[data-fecha="${f}"]`);
                if (c) c.classList.add('rango-preview');
            });
            self.actualizarAyudaPincel(`${fechas.length} ${fechas.length === 1 ? 'día' : 'días'} seleccionados: suelta para aplicar`);
        };
        const terminar = (aplicar) => {
            if (!arrastre) return;
            const a = arrastre;
            clearTimeout(a.timer);
            arrastre = null;
            grid.classList.remove('arrastrando');
            grid.querySelectorAll('.rango-preview').forEach(c => c.classList.remove('rango-preview'));
            if (!a.activo) return;
            ultimoArrastre = Date.now();
            self.actualizarAyudaPincel();
            if (!aplicar) return;
            const trabajadorId = self.puedeEditar();
            const pincel = self.pincelValido();
            if (!trabajadorId || !pincel) return;
            let fechas = self.diasDeRango(a.inicio, a.fin);
            if (pincel === PINCEL_BORRAR) {
                const mk = a.inicio.slice(0, 7);
                const asisT = (state.asistencia[mk] || {})[trabajadorId] || {};
                fechas = fechas.filter(f => asisT[f]);
                if (!fechas.length) { self.toast('Ese rango no tiene asistencia.'); return; }
                self.aplicarDias(trabajadorId, fechas, null);
            } else {
                self.aplicarDias(trabajadorId, fechas, pincel);
            }
        };
        const activar = () => {
            if (!arrastre) return;
            arrastre.activo = true;
            grid.classList.add('arrastrando');
            if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) {} }
            pintarPreview();
        };

        // Touch: mantener presionado ~0,3 s y arrastrar (un toque corto o un deslizamiento normal no activan nada)
        grid.addEventListener('touchstart', (e) => {
            if (!self.pincelValido() || e.touches.length !== 1) return;
            const t = e.touches[0];
            const c = celdaEn(t.clientX, t.clientY);
            if (!c) return;
            arrastre = { inicio: c.dataset.fecha, fin: c.dataset.fecha, x: t.clientX, y: t.clientY, activo: false, timer: setTimeout(activar, 300) };
        }, { passive: true });
        grid.addEventListener('touchmove', (e) => {
            if (!arrastre) return;
            const t = e.touches[0];
            if (!arrastre.activo) {
                // Se movió antes de tiempo: es un scroll normal
                if (Math.abs(t.clientX - arrastre.x) > 10 || Math.abs(t.clientY - arrastre.y) > 10) terminar(false);
                return;
            }
            if (e.cancelable) e.preventDefault();
            const c = celdaEn(t.clientX, t.clientY);
            if (c && c.dataset.fecha !== arrastre.fin) { arrastre.fin = c.dataset.fecha; pintarPreview(); }
        }, { passive: false });
        grid.addEventListener('touchend', (e) => {
            if (arrastre && arrastre.activo && e.cancelable) e.preventDefault(); // evita el click fantasma
            terminar(true);
        });
        grid.addEventListener('touchcancel', () => terminar(false));
        grid.addEventListener('contextmenu', (e) => { if (self.pincelValido()) e.preventDefault(); });

        // Mouse: presionar y arrastrar sobre los días
        grid.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || !self.pincelValido()) return;
            const c = celdaEn(e.clientX, e.clientY);
            if (!c) return;
            arrastre = { inicio: c.dataset.fecha, fin: c.dataset.fecha, activo: false, mouse: true };
            e.preventDefault();
        });
        document.addEventListener('mousemove', (e) => {
            if (!arrastre || !arrastre.mouse) return;
            const c = celdaEn(e.clientX, e.clientY);
            if (!c || c.dataset.fecha === arrastre.fin) return;
            arrastre.fin = c.dataset.fecha;
            if (!arrastre.activo) { arrastre.activo = true; grid.classList.add('arrastrando'); }
            pintarPreview();
        });
        document.addEventListener('mouseup', () => { if (arrastre && arrastre.mouse) terminar(true); });
    },

    // Aviso inferior no bloqueante, con botón "Deshacer" opcional
    toast: function(mensaje, onDeshacer) {
        let el = document.getElementById('app-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'app-toast';
            el.className = 'app-toast';
            document.body.appendChild(el);
        }
        el.innerHTML = '';
        const span = document.createElement('span');
        span.innerText = mensaje;
        el.appendChild(span);
        if (onDeshacer) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.innerText = 'Deshacer';
            btn.onclick = () => { onDeshacer(); };
            el.appendChild(btn);
        }
        el.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('visible'), onDeshacer ? 7000 : 3000);
    },

    abrirModalAsistenciaDia: function(fechaStr, mesKey, trabajadorId) {
        document.getElementById('fecha-seleccionada').value = fechaStr;
        document.getElementById('texto-fecha-asistencia').innerText = dayjs(fechaStr).format('dddd, D [de] MMMM [de] YYYY').replace(/^\w/, c => c.toUpperCase());
        
        const selectObra = document.getElementById('select-obra-dia');
        const inputAdelanto = document.getElementById('input-adelanto-dia');
        const infoAdelanto = document.getElementById('info-adelanto-dia');
        
        // Quitar opciones temporales de aperturas anteriores
        selectObra.querySelectorAll('option[data-temporal]').forEach(o => o.remove());

        // Ver si ya hay asistencia registrada
        if (state.asistencia[mesKey] && state.asistencia[mesKey][trabajadorId] && state.asistencia[mesKey][trabajadorId][fechaStr]) {
            const obraActualId = state.asistencia[mesKey][trabajadorId][fechaStr];
            // Si la obra ya no está activa no aparece en la lista: se agrega para no perder el registro al guardar
            if (!Array.from(selectObra.options).some(o => o.value === obraActualId)) {
                const obraActual = state.obras.find(o => o.id === obraActualId);
                const opt = document.createElement('option');
                opt.value = obraActualId;
                opt.innerText = obraActual ? `${obraActual.nombre} (terminada)` : 'Obra desconocida';
                opt.dataset.temporal = '1';
                selectObra.appendChild(opt);
            }
            selectObra.value = obraActualId;
        } else {
            selectObra.value = "";
        }
        
        // Ver si hay un adelanto registrado
        if (state.adelantos[mesKey] && state.adelantos[mesKey][trabajadorId] && state.adelantos[mesKey][trabajadorId][fechaStr]) {
            const adData = state.adelantos[mesKey][trabajadorId][fechaStr];
            inputAdelanto.value = adData.monto;
            infoAdelanto.innerText = `Ingresado el: ${adData.timestamp}`;
        } else {
            inputAdelanto.value = "";
            infoAdelanto.innerText = "";
        }
        
        // Ver si hay una nota registrada
        const inputNota = document.getElementById('input-nota-dia');
        if (state.notas[mesKey] && state.notas[mesKey][trabajadorId] && state.notas[mesKey][trabajadorId][fechaStr]) {
            inputNota.value = state.notas[mesKey][trabajadorId][fechaStr];
        } else {
            inputNota.value = "";
        }

        this.abrirModal('modal-asistencia-dia');
    },

    guardarAsistenciaDia: function() {
        const fechaStr = document.getElementById('fecha-seleccionada').value;
        const obraId = document.getElementById('select-obra-dia').value;
        const inputAdelanto = document.getElementById('input-adelanto-dia').value;
        const inputNota = document.getElementById('input-nota-dia').value.trim();
        const trabajadorId = document.getElementById('select-trabajador-asistencia').value;
        const mesKey = dayjs(fechaStr).format('YYYY-MM');
        if (!trabajadorId || !fechaStr) return;

        // Guardar Asistencia
        if (obraId) {
            if (!state.asistencia[mesKey]) state.asistencia[mesKey] = {};
            if (!state.asistencia[mesKey][trabajadorId]) state.asistencia[mesKey][trabajadorId] = {};
            state.asistencia[mesKey][trabajadorId][fechaStr] = obraId;
        } else {
            // Si el select está vacío, eliminamos la asistencia de este día
            if (state.asistencia[mesKey] && state.asistencia[mesKey][trabajadorId]) {
                delete state.asistencia[mesKey][trabajadorId][fechaStr];
            }
        }
        
        // Guardar Adelanto
        if (inputAdelanto && parseInt(inputAdelanto) > 0) {
            if (!state.adelantos[mesKey]) state.adelantos[mesKey] = {};
            if (!state.adelantos[mesKey][trabajadorId]) state.adelantos[mesKey][trabajadorId] = {};
            state.adelantos[mesKey][trabajadorId][fechaStr] = {
                monto: parseInt(inputAdelanto),
                timestamp: dayjs().format('DD/MM/YYYY HH:mm:ss')
            };
        } else {
            // Si está vacío, eliminamos el adelanto
            if (state.adelantos[mesKey] && state.adelantos[mesKey][trabajadorId]) {
                delete state.adelantos[mesKey][trabajadorId][fechaStr];
            }
        }
        
        // Guardar Nota
        if (inputNota) {
            if (!state.notas[mesKey]) state.notas[mesKey] = {};
            if (!state.notas[mesKey][trabajadorId]) state.notas[mesKey][trabajadorId] = {};
            state.notas[mesKey][trabajadorId][fechaStr] = inputNota;
        } else {
            if (state.notas[mesKey] && state.notas[mesKey][trabajadorId]) {
                delete state.notas[mesKey][trabajadorId][fechaStr];
            }
        }

        // Un solo guardado, solo con los datos de este día
        const dia = (campo) => ((state[campo][mesKey] || {})[trabajadorId] || {})[fechaStr];
        this.guardarCambios(['asistencia', 'adelantos', 'notas'].map(campo => {
            const v = dia(campo);
            return [campo, mesKey, trabajadorId, fechaStr, v === undefined ? null : v];
        }));

        this.cerrarModal('modal-asistencia-dia');
        this.renderCalendario();
        this.updateDashboard();
    },

    borrarAsistenciaDia: function() {
        const fechaStr = document.getElementById('fecha-seleccionada').value;
        const trabajadorId = document.getElementById('select-trabajador-asistencia').value;
        const mesKey = dayjs(fechaStr).format('YYYY-MM');
        if (!trabajadorId || !fechaStr) return;

        const cambios = [];
        ['asistencia', 'adelantos', 'notas'].forEach(campo => {
            const delTrab = (state[campo][mesKey] || {})[trabajadorId];
            if (delTrab && delTrab[fechaStr] !== undefined) {
                delete delTrab[fechaStr];
                cambios.push([campo, mesKey, trabajadorId, fechaStr, null]);
            }
        });
        this.guardarCambios(cambios);

        this.cerrarModal('modal-asistencia-dia');
        this.renderCalendario();
    },

    // =====================================================================
    //  v64 — Rediseño iOS: helpers, widgets, equipo, faenas, pasar lista
    // =====================================================================

    // ---------- Helpers de datos ----------
    estaActivo: function(t) { return !!t && t.activo !== false; },
    trabajadoresActivos: function() {
        return state.trabajadores.filter(t => this.estaActivo(t)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    },
    obrasActivas: function() { return state.obras.filter(o => o.estado === 'Activa'); },

    iniciales: function(nombre) {
        const p = String(nombre || '?').trim().split(/\s+/).filter(Boolean);
        return ((p[0] || '?')[0] + (p.length > 1 ? p[1][0] : '')).toUpperCase();
    },
    colorPersona: function(id) {
        const pal = ['var(--blue)', 'var(--orange)', 'var(--green)', 'var(--purple)', 'var(--pink)', 'var(--indigo)', 'var(--teal)', 'var(--brown)', 'var(--red)'];
        let h = 0;
        String(id || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
        return pal[h % pal.length];
    },
    avatarHTML: function(t, extra) {
        return `<span class="avatar ${extra || ''} ${this.estaActivo(t) ? '' : 'apagado'}" style="--av:${this.colorPersona(t.id)}">${esc(this.iniciales(t.nombre))}</span>`;
    },
    primerNombre: function(nombre) { return String(nombre || '').trim().split(/\s+/)[0] || ''; },
    plata: function(n) { return formatoMoneda.format(Math.round(n || 0)); },
    plataCorta: function(n) {
        n = Math.round(n || 0);
        if (Math.abs(n) >= 1000000) return '$' + (n / 1000000).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' M';
        if (Math.abs(n) >= 10000) return '$' + Math.round(n / 1000).toLocaleString('es-CL') + ' mil';
        return formatoMoneda.format(n);
    },
    // Totales de un trabajador en un mes
    statsTrabajador: function(tId, mesKey) {
        const t = state.trabajadores.find(x => x.id === tId);
        const dias = Object.keys(((state.asistencia[mesKey] || {})[tId]) || {}).length;
        let adelantos = 0;
        const ad = ((state.adelantos[mesKey] || {})[tId]) || {};
        for (const f in ad) adelantos += (ad[f] && ad[f].monto) || 0;
        const ganado = dias * ((t && t.sueldo) || 0);
        return { dias, adelantos, ganado, pagar: Math.max(0, ganado - adelantos) };
    },
    // Totales de una faena en un mes
    statsObra: function(oId, mesKey) {
        const porT = state.asistencia[mesKey] || {};
        let dias = 0, costo = 0;
        const personas = {};
        Object.keys(porT).forEach(tId => {
            const t = state.trabajadores.find(x => x.id === tId);
            Object.values(porT[tId] || {}).forEach(o => {
                if (o !== oId) return;
                dias++;
                costo += (t && t.sueldo) || 0;
                personas[tId] = (personas[tId] || 0) + 1;
            });
        });
        return { dias, costo, personas };
    },
    obraDe: function(tId, fecha) { return (((state.asistencia[fecha.slice(0, 7)] || {})[tId]) || {})[fecha] || null; },

    irA: function(target) {
        const item = document.querySelector(`.nav-item[data-target="${target}"]`);
        if (item) item.click();
    },

    // ---------- Apariencia ----------
    aplicarTema: function(tema) {
        try { localStorage.setItem('ui_tema', tema); } catch (e) {}
        if (tema === 'claro' || tema === 'oscuro') document.documentElement.setAttribute('data-tema', tema);
        else document.documentElement.removeAttribute('data-tema');
        document.querySelectorAll('#seg-tema button').forEach(b => b.classList.toggle('activo', b.dataset.tema === (tema || 'auto')));
    },

    prepararInterfaz: function() {
        let tema = 'auto';
        try { tema = localStorage.getItem('ui_tema') || 'auto'; } catch (e) {}
        document.querySelectorAll('#seg-tema button').forEach(b => { b.onclick = () => this.aplicarTema(b.dataset.tema); });
        this.aplicarTema(tema);

        document.querySelectorAll('#seg-reporte button').forEach(b => { b.onclick = () => this.elegirTipoReporte(b.dataset.tipo); });
        document.querySelectorAll('#seg-equipo button').forEach(b => {
            b.onclick = () => {
                state.filtroEquipo = b.dataset.filtro;
                document.querySelectorAll('#seg-equipo button').forEach(x => x.classList.toggle('activo', x === b));
                this.renderTrabajadores();
            };
        });
        document.querySelectorAll('#seg-lista-dia button').forEach(b => {
            b.onclick = () => {
                if (b.dataset.dia === 'otro') {
                    const inp = document.getElementById('lista-fecha-input');
                    inp.value = listaEstado ? listaEstado.fecha : dayjs().format('YYYY-MM-DD');
                    try { inp.showPicker(); } catch (e) { inp.click(); }
                } else {
                    this.cambiarFechaLista(dayjs().add(parseInt(b.dataset.dia), 'day').format('YYYY-MM-DD'));
                }
            };
        });

        // Tocar fuera de una hoja la cierra (como en iOS); Esc también
        document.querySelectorAll('.modal-overlay').forEach(ov => {
            ov.addEventListener('click', (e) => { if (e.target === ov) this.cerrarModal(ov.id); });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const abiertos = document.querySelectorAll('.modal-overlay.active');
            if (abiertos.length) this.cerrarModal(abiertos[abiertos.length - 1].id);
        });

        const ver = document.getElementById('app-version');
        if (ver) ver.innerText = APP_VERSION;
    },

    // ---------- Inicio: widgets ----------
    updateDashboard: function() {
        const cont = document.getElementById('widgets');
        const verEl = document.getElementById('app-version');
        if (verEl) verEl.innerText = APP_VERSION;
        const mesBtn = document.getElementById('current-month-dashboard');
        if (mesBtn) mesBtn.innerText = state.currentMesAsistencia.format('MMMM YYYY');
        if (!cont) return;

        const hoy = dayjs();
        const hoyStr = hoy.format('YYYY-MM-DD');
        const h = hoy.hour();
        const fechaEl = document.getElementById('inicio-fecha');
        if (fechaEl) fechaEl.innerText = hoy.format('dddd D [de] MMMM');
        const saludo = document.getElementById('inicio-saludo');
        if (saludo) saludo.innerText = h < 12 ? 'Buenos días' : (h < 20 ? 'Buenas tardes' : 'Buenas noches');

        const activos = this.trabajadoresActivos();
        const apagados = state.trabajadores.length - activos.length;
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const mesTxt = state.currentMesAsistencia.format('MMMM');

        // Hoy
        const presentes = activos.filter(t => this.obraDe(t.id, hoyStr));
        const pend = activos.filter(t => !this.obraDe(t.id, hoyStr));
        const frac = activos.length ? presentes.length / activos.length : 0;
        const R = 40, C = 2 * Math.PI * R;
        const feriadoHoy = feriadoDe(hoyStr);
        const notaHoy = feriadoHoy ? `Feriado: ${esc(feriadoHoy)}` : (hoy.day() === 0 ? 'Domingo' : 'en faena hoy');

        // Mes
        let ganado = 0, adelantos = 0, jornadas = 0;
        state.trabajadores.forEach(t => {
            const s = this.statsTrabajador(t.id, mesKey);
            ganado += s.ganado; adelantos += s.adelantos; jornadas += s.dias;
        });
        const porPagar = Math.max(0, ganado - adelantos);

        // Semana actual (lunes a domingo)
        const lunes = hoy.subtract((hoy.day() + 6) % 7, 'day');
        const semana = [];
        for (let i = 0; i < 7; i++) {
            const d = lunes.add(i, 'day');
            const f = d.format('YYYY-MM-DD');
            const porT = state.asistencia[f.slice(0, 7)] || {};
            let n = 0;
            Object.keys(porT).forEach(tId => { if (porT[tId] && porT[tId][f]) n++; });
            semana.push({ d, f, n });
        }
        const maxSem = Math.max(1, ...semana.map(s => s.n), activos.length);
        const totalSem = semana.reduce((a, s) => a + s.n, 0);

        // Faenas del mes
        const faenas = state.obras.map(o => ({ o, s: this.statsObra(o.id, mesKey) }))
            .filter(x => x.s.dias > 0 || x.o.estado === 'Activa')
            .sort((a, b) => b.s.costo - a.s.costo);
        const maxCosto = Math.max(1, ...faenas.map(x => x.s.costo));
        const nFaenasConDias = faenas.filter(x => x.s.dias > 0).length;

        // Próximo feriado
        let prox = null;
        const todos = Object.assign({}, FERIADOS_BASE, state.feriados || {});
        Object.keys(todos).sort().some(f => { if (f >= hoyStr) { prox = { f, n: todos[f] }; return true; } return false; });

        let html = `
        <div class="widget w-medium w-hoy tap" onclick="app.abrirPasarLista()">
            <div class="w-head"><i class="ph-fill ph-sun"></i> Hoy <span class="w-head-right">${hoy.format('ddd D MMM')}</span></div>
            <div class="w-hoy-flex">
                <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
                    <circle class="ring-bg" cx="50" cy="50" r="${R}"/>
                    <circle class="ring-fg" cx="50" cy="50" r="${R}" transform="rotate(-90 50 50)" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}"/>
                </svg>
                <div>
                    <div class="w-big">${presentes.length}<span style="font-size:0.5em; opacity:0.75;"> / ${activos.length}</span></div>
                    <div class="w-sub">${notaHoy}</div>
                </div>
            </div>
            <button type="button" class="w-cta"><i class="ph-bold ph-check-circle"></i> ${presentes.length ? 'Revisar lista de hoy' : 'Pasar lista de hoy'}</button>
        </div>

        <div class="widget tap" style="--wc: var(--green)" onclick="app.irA('view-reportes')">
            <div class="w-head"><i class="ph-fill ph-wallet"></i> Por pagar</div>
            <div class="w-body">
                <div class="w-mid">${this.plata(porPagar)}</div>
                <div class="w-sub">${mesTxt}</div>
            </div>
            <div class="w-foot">Ganado ${this.plataCorta(ganado)}<br>Adelantos <span style="color:var(--red)">−${this.plataCorta(adelantos)}</span></div>
        </div>

        <div class="widget tap" style="--wc: var(--orange)" onclick="app.irA('asistencia')">
            <div class="w-head"><i class="ph-fill ph-calendar-check"></i> Jornadas</div>
            <div class="w-body">
                <div class="w-big">${jornadas}</div>
                <div class="w-sub">días-hombre en ${mesTxt}</div>
            </div>
            <div class="w-foot">${nFaenasConDias} ${nFaenasConDias === 1 ? 'faena' : 'faenas'} con trabajo</div>
        </div>

        <div class="widget w-medium" style="--wc: var(--teal)">
            <div class="w-head"><i class="ph-fill ph-chart-bar"></i> Esta semana <span class="w-head-right">${totalSem} jornadas</span></div>
            <div class="barras">
                ${semana.map(s => `
                <div class="barra ${s.f === hoyStr ? 'hoy' : ''}" title="${s.d.format('dddd D')}: ${s.n}">
                    <span class="barra-n">${s.n || ''}</span>
                    <div class="barra-col" style="height:100%"><span style="height:${Math.round(100 * s.n / maxSem)}%"></span></div>
                    <span class="barra-d">${s.d.format('dd').slice(0, 2)}</span>
                </div>`).join('')}
            </div>
        </div>

        <div class="widget w-medium tap" style="--wc: var(--red)" onclick="app.abrirPasarLista()">
            <div class="w-head"><i class="ph-fill ph-user-circle-dashed"></i> Sin registrar hoy <span class="w-head-right">${pend.length}</span></div>
            ${activos.length === 0
                ? `<div class="w-sub" style="margin-top:10px">Agrega trabajadores en Equipo.</div>`
                : pend.length === 0
                    ? `<div class="w-ok"><i class="ph-fill ph-check-circle"></i> Todo el equipo tiene registro hoy</div>`
                    : `<div class="w-lista">${pend.slice(0, 12).map(t => this.avatarHTML(t)).join('')}${pend.length > 12 ? `<span class="avatar" style="--av: var(--gray)">+${pend.length - 12}</span>` : ''}</div>
                       <div class="w-foot" style="margin-top:10px">${pend.slice(0, 3).map(t => esc(this.primerNombre(t.nombre))).join(', ')}${pend.length > 3 ? ' y otros' : ''}</div>`}
        </div>

        <div class="widget w-medium tap" style="--wc: var(--indigo)" onclick="app.irA('obras')">
            <div class="w-head"><i class="ph-fill ph-hard-hat"></i> Faenas · ${mesTxt}</div>
            ${faenas.length === 0 ? `<div class="w-sub" style="margin-top:10px">Crea tu primera faena.</div>` : `
            <div class="w-faenas">
                ${faenas.slice(0, 4).map(x => `
                <div class="wf-row" style="--obra-color:${this.colorObra(x.o.id)}">
                    <div class="wf-nombre"><i class="wf-dot"></i><span>${esc(x.o.nombre)}</span></div>
                    <div class="wf-monto">${this.plataCorta(x.s.costo)} <span class="wf-dias">· ${x.s.dias} d</span></div>
                    <div class="wf-barra"><span style="width:${Math.round(100 * x.s.costo / maxCosto)}%"></span></div>
                </div>`).join('')}
            </div>`}
        </div>

        <div class="widget tap" style="--wc: var(--purple)" onclick="app.irA('trabajadores')">
            <div class="w-head"><i class="ph-fill ph-users-three"></i> Equipo</div>
            <div class="w-body">
                <div class="w-big">${activos.length}</div>
                <div class="w-sub">activos</div>
            </div>
            <div class="w-foot">${apagados} ${apagados === 1 ? 'apagado' : 'apagados'}</div>
        </div>

        <div class="widget" style="--wc: var(--red)">
            <div class="w-head"><i class="ph-fill ph-flag-banner"></i> Próximo feriado</div>
            ${prox ? `<div class="w-body">
                <div class="w-mid">${dayjs(prox.f).format('D MMM')}</div>
                <div class="w-sub"><span class="cap1">${dayjs(prox.f).format('dddd')}</span></div>
            </div>
            <div class="w-foot">${esc(prox.n)}${dayjs(prox.f).diff(hoy.startOf('day'), 'day') > 0 ? ` · en ${dayjs(prox.f).diff(hoy.startOf('day'), 'day')} días` : ' · hoy'}</div>` : `<div class="w-sub" style="margin-top:10px">Sin feriados cargados.</div>`}
        </div>`;
        cont.innerHTML = html;
    },

    // ---------- Equipo ----------
    renderTrabajadores: function() {
        const cont = document.getElementById('lista-equipo');
        if (!cont) return;
        const filtro = state.filtroEquipo || 'activos';
        const q = (document.getElementById('buscar-equipo') || {}).value || '';
        const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        const nq = norm(q).trim();
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');

        const nAct = state.trabajadores.filter(t => this.estaActivo(t)).length;
        const nOff = state.trabajadores.length - nAct;
        const seg = document.querySelectorAll('#seg-equipo button');
        if (seg.length === 3) {
            seg[0].innerText = `Activos (${nAct})`;
            seg[1].innerText = `Apagados (${nOff})`;
            seg[2].innerText = `Todos (${state.trabajadores.length})`;
            seg.forEach(b => b.classList.toggle('activo', b.dataset.filtro === filtro));
        }

        let lista = state.trabajadores.slice().sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
        if (filtro === 'activos') lista = lista.filter(t => this.estaActivo(t));
        if (filtro === 'inactivos') lista = lista.filter(t => !this.estaActivo(t));
        if (nq) lista = lista.filter(t => norm(t.nombre + ' ' + t.rut + ' ' + t.especialidad).includes(nq));

        if (state.trabajadores.length === 0) {
            cont.innerHTML = `<div class="empty-state"><i class="ph ph-users-three"></i>Aún no hay trabajadores.<br><button type="button" class="btn-primary" style="margin-top:16px" onclick="app.abrirModal('modal-trabajador')"><i class="ph-bold ph-plus"></i> Agregar trabajador</button></div>`;
            return;
        }
        if (lista.length === 0) {
            cont.innerHTML = `<div class="empty-state"><i class="ph ph-magnifying-glass"></i>${nq ? 'Sin resultados.' : (filtro === 'inactivos' ? 'No hay trabajadores apagados.' : 'No hay trabajadores activos.')}</div>`;
            return;
        }
        cont.innerHTML = `<div class="group">${lista.map(t => {
            const s = this.statsTrabajador(t.id, mesKey);
            return `<button type="button" class="persona-row tap" onclick="app.abrirPersona('${esc(t.id)}')">
                ${this.avatarHTML(t)}
                <span class="persona-info">
                    <span class="persona-nombre" style="display:block">${esc(t.nombre)}${this.estaActivo(t) ? '' : '<span class="tag-apagado">Apagado</span>'}</span>
                    <span class="persona-sub" style="display:block">${esc(t.especialidad || 'Sin oficio')} · ${this.plata(t.sueldo)}/día</span>
                </span>
                <span class="persona-dias">${s.dias ? s.dias + ' d' : ''}</span>
                <i class="ph ph-caret-right row-chevron"></i>
            </button>`;
        }).join('')}
            <button type="button" class="row row-btn" onclick="app.abrirModal('modal-trabajador')" style="color:var(--blue)">
                <span class="row-icon" style="--c: var(--blue)"><i class="ph-bold ph-plus"></i></span><span class="row-label">Agregar trabajador</span>
            </button>
        </div>
        <p class="group-footnote">Días trabajados en ${state.currentMesAsistencia.format('MMMM YYYY')}.</p>`;
    },

    abrirPersona: function(id) {
        const t = state.trabajadores.find(x => x.id === id);
        if (!t) return;
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const s = this.statsTrabajador(id, mesKey);
        const porObra = {};
        Object.values(((state.asistencia[mesKey] || {})[id]) || {}).forEach(o => { porObra[o] = (porObra[o] || 0) + 1; });
        const filasObra = Object.keys(porObra).map(oId => {
            const o = state.obras.find(x => x.id === oId);
            return `<div class="row" style="--obra-color:${this.colorObra(oId)}"><i class="wf-dot"></i><span class="row-label">${esc(o ? o.nombre : 'Faena eliminada')}</span><span class="row-value">${porObra[oId]} d</span></div>`;
        }).join('');

        document.getElementById('persona-detalle').innerHTML = `
            <div class="ficha-hero">
                ${this.avatarHTML(t, 'lg')}
                <h3>${esc(t.nombre)}</h3>
                <p>${esc(t.especialidad || 'Sin oficio')}${t.rut ? ' · ' + esc(t.rut) : ''}</p>
            </div>
            <p class="group-caption">${state.currentMesAsistencia.format('MMMM YYYY')}</p>
            <div class="tiles">
                <div class="tile"><b>${s.dias}</b><span>días</span></div>
                <div class="tile rojo"><b>${this.plataCorta(s.adelantos)}</b><span>adelantos</span></div>
                <div class="tile verde"><b>${this.plataCorta(s.pagar)}</b><span>a pagar</span></div>
            </div>
            ${filasObra ? `<div class="group">${filasObra}</div>` : ''}
            <div class="group">
                <label class="row">
                    <span class="row-icon" style="--c: var(--green)"><i class="ph-fill ph-power"></i></span>
                    <span class="row-label">Activo</span>
                    <input type="checkbox" class="switch" id="persona-activo" ${this.estaActivo(t) ? 'checked' : ''} onchange="app.cambiarActivo('${esc(t.id)}', this.checked)">
                </label>
                <div class="row">
                    <span class="row-icon" style="--c: var(--orange)"><i class="ph-fill ph-coins"></i></span>
                    <span class="row-label">Sueldo por día</span>
                    <span class="row-value">${this.plata(t.sueldo)}</span>
                </div>
            </div>
            <p class="group-footnote">Apágalo cuando deje de trabajar contigo: no aparecerá al pasar lista, pero su historial se conserva.</p>
            <div class="group">
                <button type="button" class="row row-btn" onclick="app.verCalendarioDe('${esc(t.id)}')">
                    <span class="row-icon" style="--c: var(--red)"><i class="ph-fill ph-calendar-dots"></i></span>
                    <span class="row-label">Ver calendario</span><i class="ph ph-caret-right row-chevron"></i>
                </button>
                <button type="button" class="row row-btn" onclick="app.verReporteTrabajador('${esc(t.id)}')">
                    <span class="row-icon" style="--c: var(--indigo)"><i class="ph-fill ph-file-text"></i></span>
                    <span class="row-label">Liquidación del mes (PDF)</span><i class="ph ph-caret-right row-chevron"></i>
                </button>
                <button type="button" class="row row-btn" onclick="app.compartirDe('${esc(t.id)}')">
                    <span class="row-icon" style="--c: var(--green)"><i class="ph-fill ph-share-fat"></i></span>
                    <span class="row-label">Compartir resumen</span><i class="ph ph-caret-right row-chevron"></i>
                </button>
                <button type="button" class="row row-btn" onclick="app.cerrarModal('modal-persona'); app.abrirModal('modal-trabajador', '${esc(t.id)}')">
                    <span class="row-icon" style="--c: var(--gray)"><i class="ph-fill ph-pencil-simple"></i></span>
                    <span class="row-label">Editar datos</span><i class="ph ph-caret-right row-chevron"></i>
                </button>
            </div>`;
        this.abrirModal('modal-persona');
    },

    cambiarActivo: function(id, valor) {
        const t = state.trabajadores.find(x => x.id === id);
        if (!t) return;
        if (valor) delete t.activo; else t.activo = false; // campo opcional: ausente = activo
        this.guardarDatos('trabajadores', state.trabajadores);
        this.renderTrabajadores();
        this.updateSelects();
        this.renderCalendario();
        if (document.getElementById('modal-persona').classList.contains('active')) this.abrirPersona(id);
        this.toast(valor ? `${this.primerNombre(t.nombre)} está activo` : `${this.primerNombre(t.nombre)} quedó apagado`);
    },

    verCalendarioDe: function(id) {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        this.irA('asistencia');
        this.seleccionarTrabajador(id);
    },
    compartirDe: function(id) {
        this.seleccionarTrabajador(id);
        this.compartirResumen();
    },
    seleccionarTrabajador: function(id) {
        const sel = document.getElementById('select-trabajador-asistencia');
        if (!sel) return;
        if (!Array.from(sel.options).some(o => o.value === id)) this.updateSelects();
        sel.value = id;
        this.cambiarTrabajadorAsistencia();
    },

    // Formatea RUT chileno mientras se escribe: 12.345.678-9
    formatearRutInput: function(inp) {
        let v = inp.value.replace(/[^0-9kK]/g, '').toUpperCase();
        if (v.length > 9) v = v.slice(0, 9);
        if (v.length < 2) { inp.value = v; return; }
        const cuerpo = v.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        inp.value = cuerpo + '-' + v.slice(-1);
    },

    prepararFormTrabajador: function(editando) {
        const oficiosBase = ['Maestro', 'Ayudante', 'Jornal', 'Carpintero', 'Albañil', 'Enfierrador', 'Electricista', 'Gasfíter', 'Soldador', 'Pintor', 'Operador', 'Jefe de obra'];
        const usados = Array.from(new Set(state.trabajadores.map(t => (t.especialidad || '').trim()).filter(Boolean)));
        const oficios = Array.from(new Set(usados.concat(oficiosBase))).slice(0, 12);
        const chipsO = document.getElementById('chips-oficio');
        chipsO.innerHTML = oficios.map(o => `<button type="button" class="mini-chip" data-v="${esc(o)}">${esc(o)}</button>`).join('');
        chipsO.querySelectorAll('button').forEach(b => b.onclick = () => {
            document.getElementById('trabajador-especialidad').value = b.dataset.v;
            chipsO.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x === b));
        });
        document.getElementById('lista-oficios').innerHTML = oficios.map(o => `<option value="${esc(o)}">`).join('');

        const sueldos = Array.from(new Set(state.trabajadores.map(t => t.sueldo).filter(Boolean).concat([25000, 30000, 35000, 40000, 45000, 50000]))).sort((a, b) => a - b).slice(0, 8);
        const chipsS = document.getElementById('chips-sueldo');
        chipsS.innerHTML = sueldos.map(s => `<button type="button" class="mini-chip" data-v="${s}">${this.plata(s)}</button>`).join('');
        chipsS.querySelectorAll('button').forEach(b => b.onclick = () => {
            document.getElementById('trabajador-sueldo').value = b.dataset.v;
            chipsS.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x === b));
        });
        const esp = document.getElementById('trabajador-especialidad').value;
        const sue = document.getElementById('trabajador-sueldo').value;
        chipsO.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x.dataset.v === esp));
        chipsS.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x.dataset.v === String(sue)));

        document.getElementById('btn-guardar-otro').style.display = editando ? 'none' : '';
        document.getElementById('btn-eliminar-trabajador').style.display = editando ? '' : 'none';
    },

    guardarTrabajadorYOtro: function() {
        this._agregarOtro = true;
        const form = document.getElementById('form-trabajador');
        if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true }));
        setTimeout(() => { this._agregarOtro = false; }, 0);
    },

    // ---------- Faenas ----------
    renderObras: function() {
        const cont = document.getElementById('lista-faenas');
        if (!cont) return;
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const lista = state.obras.slice().sort((a, b) => (a.estado === 'Activa' ? 0 : 1) - (b.estado === 'Activa' ? 0 : 1));
        cont.innerHTML = lista.map(o => {
            const s = this.statsObra(o.id, mesKey);
            const activa = o.estado === 'Activa';
            return `<button type="button" class="faena-card ${activa ? '' : 'terminada'}" style="--obra-color:${this.colorObra(o.id)}" onclick="app.abrirFaena('${esc(o.id)}')">
                <div class="fc-top">
                    <span class="fc-icono"><i class="ph-fill ph-hard-hat"></i></span>
                    <div style="min-width:0">
                        <div class="fc-nombre">${esc(o.nombre)}</div>
                        <div class="fc-dir">${esc(o.direccion || 'Sin dirección')}</div>
                    </div>
                    <span class="estado-badge ${activa ? 'activa' : 'terminada'}">${activa ? 'Activa' : 'Terminada'}</span>
                </div>
                <div class="fc-stats">
                    <div class="fc-stat"><b>${s.dias}</b><span>jornadas</span></div>
                    <div class="fc-stat"><b>${Object.keys(s.personas).length}</b><span>personas</span></div>
                    <div class="fc-stat"><b>${this.plataCorta(s.costo)}</b><span>mano de obra</span></div>
                </div>
            </button>`;
        }).join('') + `<button type="button" class="faena-card fc-add" onclick="app.abrirModal('modal-obra')"><i class="ph-bold ph-plus-circle" style="font-size:24px"></i> Nueva faena</button>`;
    },

    abrirFaena: function(id) {
        const o = state.obras.find(x => x.id === id);
        if (!o) return;
        const mesKey = state.currentMesAsistencia.format('YYYY-MM');
        const s = this.statsObra(id, mesKey);
        const personas = Object.keys(s.personas).map(tId => ({ t: state.trabajadores.find(x => x.id === tId), n: s.personas[tId] }))
            .filter(x => x.t).sort((a, b) => b.n - a.n);
        document.getElementById('faena-detalle').innerHTML = `
            <div class="ficha-hero" style="--obra-color:${this.colorObra(o.id)}">
                <div class="ficha-icono"><i class="ph-fill ph-hard-hat"></i></div>
                <h3>${esc(o.nombre)}</h3>
                <p>${esc(o.direccion || 'Sin dirección')}</p>
            </div>
            <p class="group-caption">${state.currentMesAsistencia.format('MMMM YYYY')}</p>
            <div class="tiles">
                <div class="tile"><b>${s.dias}</b><span>jornadas</span></div>
                <div class="tile"><b>${personas.length}</b><span>personas</span></div>
                <div class="tile verde"><b>${this.plataCorta(s.costo)}</b><span>mano de obra</span></div>
            </div>
            <div class="group">
                <label class="row">
                    <span class="row-icon" style="--c: var(--green)"><i class="ph-fill ph-power"></i></span>
                    <span class="row-label">Faena activa</span>
                    <input type="checkbox" class="switch" id="faena-activa" ${o.estado === 'Activa' ? 'checked' : ''} onchange="app.cambiarEstadoObra('${esc(o.id)}', this.checked)">
                </label>
            </div>
            ${personas.length ? `<p class="group-caption">Quiénes trabajaron</p><div class="group">${personas.map(x => `
                <button type="button" class="persona-row tap" onclick="app.cerrarModal('modal-faena'); app.abrirPersona('${esc(x.t.id)}')">
                    ${this.avatarHTML(x.t)}
                    <span class="persona-info"><span class="persona-nombre" style="display:block">${esc(x.t.nombre)}</span><span class="persona-sub" style="display:block">${esc(x.t.especialidad || '')}</span></span>
                    <span class="persona-dias">${x.n} d</span>
                </button>`).join('')}</div>` : `<p class="sheet-lead" style="text-align:center">Nadie ha trabajado aquí este mes.</p>`}
            <div class="group">
                <button type="button" class="row row-btn" onclick="app.cerrarModal('modal-faena'); app.abrirModal('modal-obra', '${esc(o.id)}')">
                    <span class="row-icon" style="--c: var(--gray)"><i class="ph-fill ph-pencil-simple"></i></span>
                    <span class="row-label">Editar faena</span><i class="ph ph-caret-right row-chevron"></i>
                </button>
            </div>`;
        this.abrirModal('modal-faena');
    },

    cambiarEstadoObra: function(id, activa) {
        const o = state.obras.find(x => x.id === id);
        if (!o) return;
        o.estado = activa ? 'Activa' : 'Terminada';
        this.guardarDatos('obras', state.obras);
        this.renderObras();
        this.updateSelects();
        this.updateDashboard();
        this.renderCalendario();
        this.toast(activa ? `${o.nombre}: activa` : `${o.nombre}: terminada`);
    },

    // ---------- Tira de trabajadores (Asistencia) ----------
    renderStrip: function() {
        const cont = document.getElementById('strip-trabajadores');
        if (!cont) return;
        const sel = document.getElementById('select-trabajador-asistencia').value;
        let lista = this.trabajadoresActivos();
        const actual = state.trabajadores.find(t => t.id === sel);
        if (actual && !this.estaActivo(actual)) lista = [actual].concat(lista);
        if (!lista.length) {
            cont.innerHTML = `<div class="strip-vacio">Agrega trabajadores en la pestaña Equipo.</div>`;
            return;
        }
        cont.innerHTML = lista.map(t => `<button type="button" class="strip-item ${t.id === sel ? 'activo' : ''}" data-id="${esc(t.id)}">
            ${this.avatarHTML(t)}<span>${esc(this.primerNombre(t.nombre))}</span></button>`).join('');
        cont.querySelectorAll('.strip-item').forEach(b => b.onclick = () => this.seleccionarTrabajador(b.dataset.id));
        const act = cont.querySelector('.strip-item.activo');
        if (act && act.scrollIntoView) {
            const r = act.getBoundingClientRect(), rc = cont.getBoundingClientRect();
            if (r.left < rc.left || r.right > rc.right) cont.scrollLeft += (r.left - rc.left) - rc.width / 2 + r.width / 2;
        }
    },

    // ---------- Hoja de acciones ----------
    abrirAcciones: function(titulo, opciones, alElegir) {
        const cont = document.getElementById('acciones-lista');
        cont.innerHTML = (titulo ? `<div class="action-title">${esc(titulo)}</div>` : '') + opciones.map((op, i) =>
            `<button type="button" data-i="${i}" class="${op.seleccionada ? 'seleccionada' : ''} ${op.destructiva ? 'destructiva' : ''}" ${op.color ? `style="--obra-color:${op.color}"` : ''}>
                ${op.color ? '<i class="wf-dot"></i>' : ''}${esc(op.label)}${op.seleccionada ? ' <i class="ph-bold ph-check"></i>' : ''}</button>`).join('');
        cont.querySelectorAll('button').forEach(b => b.onclick = () => {
            this.cerrarModal('modal-acciones');
            alElegir(opciones[parseInt(b.dataset.i)].valor);
        });
        document.getElementById('modal-acciones').classList.add('active');
    },

    // ---------- Pasar lista ----------
    abrirPasarLista: function(fecha) {
        if (!this.obrasActivas().length) {
            this.toast('Primero crea una faena activa.');
            this.irA('obras');
            return;
        }
        if (!this.trabajadoresActivos().length) {
            this.toast('Primero agrega trabajadores.');
            this.irA('trabajadores');
            return;
        }
        document.getElementById('lista-buscar').value = '';
        this.cambiarFechaLista(fecha || dayjs().format('YYYY-MM-DD'), true);
        this.abrirModal('modal-lista');
    },

    listaDirty: function() {
        if (!listaEstado) return false;
        return Object.keys(listaEstado.marcas).some(id => (listaEstado.marcas[id] || null) !== (listaEstado.original[id] || null));
    },

    cambiarFechaLista: function(fecha, forzar) {
        if (!fecha) return;
        if (!forzar && this.listaDirty() && !confirm('Tienes cambios sin guardar en este día. ¿Descartarlos?')) {
            this.marcarSegmentoFecha();
            return;
        }
        const activas = this.obrasActivas();
        const original = {};
        const visibles = this.personasLista(fecha);
        visibles.forEach(t => { original[t.id] = this.obraDe(t.id, fecha); });

        // Faena por defecto: la más usada ese día; si no, la última elegida; si no, la primera activa
        const cuenta = {};
        Object.values(original).forEach(o => { if (o && activas.some(a => a.id === o)) cuenta[o] = (cuenta[o] || 0) + 1; });
        let def = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
        if (!def) {
            let ultima = '';
            try { ultima = localStorage.getItem('ui_ultima_faena') || ''; } catch (e) {}
            def = activas.some(a => a.id === ultima) ? ultima : activas[0].id;
        }
        listaEstado = { fecha, faena: def, original, marcas: Object.assign({}, original) };
        this.marcarSegmentoFecha();
        this.renderPasarLista();
    },

    marcarSegmentoFecha: function() {
        if (!listaEstado) return;
        const f = listaEstado.fecha;
        const hoy = dayjs().format('YYYY-MM-DD'), ayer = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
        const clave = f === hoy ? '0' : (f === ayer ? '-1' : 'otro');
        document.querySelectorAll('#seg-lista-dia button').forEach(b => b.classList.toggle('activo', b.dataset.dia === clave));
        const fer = feriadoDe(f);
        document.getElementById('lista-fecha-texto').innerHTML = `<b>${dayjs(f).format('dddd D [de] MMMM YYYY')}</b>${fer ? ` · <span style="color:var(--red)">${esc(fer)}</span>` : (dayjs(f).day() === 0 ? ' · <span style="color:var(--red)">domingo</span>' : '')}`;
    },

    // Trabajadores que aparecen en la lista: activos + los apagados que ya tienen registro ese día
    personasLista: function(fecha) {
        const act = this.trabajadoresActivos();
        const extra = state.trabajadores.filter(t => !this.estaActivo(t) && this.obraDe(t.id, fecha));
        return act.concat(extra);
    },

    renderPasarLista: function() {
        if (!listaEstado) return;
        const L = listaEstado;
        const activas = this.obrasActivas();

        const chips = document.getElementById('lista-faenas-chips');
        chips.innerHTML = activas.map(o => `<button type="button" class="chip-faena ${o.id === L.faena ? 'activo' : ''}" data-id="${esc(o.id)}" style="--obra-color:${this.colorObra(o.id)}"><i class="wf-dot"></i><span>${esc(o.nombre)}</span></button>`).join('');
        chips.querySelectorAll('.chip-faena').forEach(b => b.onclick = () => this.elegirFaenaLista(b.dataset.id));

        const personas = this.personasLista(L.fecha);
        document.getElementById('lista-buscar-wrap').style.display = personas.length > 8 ? '' : 'none';
        const q = (document.getElementById('lista-buscar').value || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
        const visibles = q ? personas.filter(t => (t.nombre || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)) : personas;

        const cont = document.getElementById('lista-personas');
        cont.innerHTML = visibles.map(t => {
            const o = L.marcas[t.id];
            const obra = o ? state.obras.find(x => x.id === o) : null;
            return `<div class="persona-row ${o ? 'marcado' : ''}" data-id="${esc(t.id)}" role="checkbox" aria-checked="${o ? 'true' : 'false'}" tabindex="0">
                ${this.avatarHTML(t)}
                <span class="persona-info">
                    <span class="persona-nombre" style="display:block">${esc(t.nombre)}</span>
                    <span class="persona-sub persona-oficio">${esc(t.especialidad || '')}</span>
                    <button type="button" class="faena-tag" data-tag="${esc(t.id)}" style="--obra-color:${o ? this.colorObra(o) : 'var(--gray)'}"><i class="wf-dot"></i>${obra ? esc(obra.nombre) : (o ? 'Faena eliminada' : '')}<i class="ph-bold ph-caret-down"></i></button>
                </span>
                <span class="check-circle"><i class="ph-bold ph-check"></i></span>
            </div>`;
        }).join('') || `<div class="empty-state">Sin resultados.</div>`;

        cont.querySelectorAll('.persona-row').forEach(row => {
            row.onclick = (e) => {
                if (e.target.closest('.faena-tag')) return;
                this.toggleLista(row.dataset.id);
            };
            row.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.toggleLista(row.dataset.id); } };
        });
        cont.querySelectorAll('.faena-tag').forEach(b => b.onclick = (e) => {
            e.stopPropagation();
            this.elegirFaenaPersona(b.dataset.tag);
        });
        this.actualizarContadorLista();
    },

    actualizarContadorLista: function() {
        const n = Object.values(listaEstado.marcas).filter(Boolean).length;
        const total = this.personasLista(listaEstado.fecha).length;
        const dirty = this.listaDirty();
        const btn = document.getElementById('lista-guardar-grande');
        btn.innerHTML = `<i class="ph-bold ph-check"></i> Guardar · ${n} de ${total} ${n === 1 ? 'presente' : 'presentes'}`;
        btn.style.opacity = dirty ? '1' : '0.55';
    },

    toggleLista: function(id) {
        const L = listaEstado;
        L.marcas[id] = L.marcas[id] ? null : L.faena;
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
        const row = document.querySelector(`#lista-personas .persona-row[data-id="${id}"]`);
        if (row) {
            const o = L.marcas[id];
            row.classList.toggle('marcado', !!o);
            row.setAttribute('aria-checked', o ? 'true' : 'false');
            const tag = row.querySelector('.faena-tag');
            const obra = o ? state.obras.find(x => x.id === o) : null;
            tag.style.setProperty('--obra-color', o ? this.colorObra(o) : 'var(--gray)');
            tag.innerHTML = `<i class="wf-dot"></i>${obra ? esc(obra.nombre) : ''}<i class="ph-bold ph-caret-down"></i>`;
        }
        this.actualizarContadorLista();
    },

    elegirFaenaLista: function(id) {
        const L = listaEstado;
        const anterior = L.faena;
        L.faena = id;
        try { localStorage.setItem('ui_ultima_faena', id); } catch (e) {}
        // Los marcados con la faena anterior (y que no se cambiaron a mano) se mueven a la nueva
        Object.keys(L.marcas).forEach(t => {
            if (L.marcas[t] === anterior && L.original[t] !== anterior) L.marcas[t] = id;
        });
        this.renderPasarLista();
    },

    elegirFaenaPersona: function(tId) {
        const L = listaEstado;
        const t = state.trabajadores.find(x => x.id === tId);
        const opciones = this.obrasActivas().map(o => ({ label: o.nombre, valor: o.id, color: this.colorObra(o.id), seleccionada: L.marcas[tId] === o.id }));
        if (L.marcas[tId]) opciones.push({ label: 'No trabajó', valor: null, destructiva: true });
        this.abrirAcciones(t ? `¿Dónde trabajó ${this.primerNombre(t.nombre)}?` : '', opciones, (valor) => {
            L.marcas[tId] = valor;
            this.renderPasarLista();
        });
    },

    listaMarcarTodos: function(valor) {
        const L = listaEstado;
        this.personasLista(L.fecha).forEach(t => {
            if (valor) { if (!L.marcas[t.id] && this.estaActivo(t)) L.marcas[t.id] = L.faena; }
            else L.marcas[t.id] = null;
        });
        this.renderPasarLista();
    },

    // Copia la asistencia del último día anterior que tenga registros (hasta 14 días atrás)
    listaCopiarAnterior: function() {
        const L = listaEstado;
        const personas = this.personasLista(L.fecha);
        let d = dayjs(L.fecha);
        for (let i = 0; i < 14; i++) {
            d = d.subtract(1, 'day');
            const f = d.format('YYYY-MM-DD');
            const marcas = {};
            let n = 0;
            personas.forEach(t => { const o = this.obraDe(t.id, f); if (o) { marcas[t.id] = o; n++; } });
            if (n) {
                personas.forEach(t => { L.marcas[t.id] = marcas[t.id] || null; });
                this.renderPasarLista();
                this.toast(`Copiado del ${d.format('dddd D')}: ${n} ${n === 1 ? 'persona' : 'personas'}`);
                return;
            }
        }
        this.toast('No hay registros en los 14 días anteriores.');
    },

    guardarPasarLista: function() {
        const L = listaEstado;
        if (!L) return;
        if (db && !cloudReady && Date.now() - inicioApp < 5000) {
            this.toast('Sincronizando datos… intenta de nuevo en un segundo.');
            return;
        }
        const f = L.fecha, mk = f.slice(0, 7);
        const cambios = [], previo = [];
        Object.keys(L.marcas).forEach(tId => {
            const nuevo = L.marcas[tId] || null;
            const antes = this.obraDe(tId, f);
            if (nuevo === antes) return;
            if (nuevo) {
                if (!state.asistencia[mk]) state.asistencia[mk] = {};
                if (!state.asistencia[mk][tId]) state.asistencia[mk][tId] = {};
                state.asistencia[mk][tId][f] = nuevo;
            } else if (state.asistencia[mk] && state.asistencia[mk][tId]) {
                delete state.asistencia[mk][tId][f];
            }
            cambios.push(['asistencia', mk, tId, f, nuevo]);
            previo.push(['asistencia', mk, tId, f, antes]);
        });
        this.cerrarModal('modal-lista');
        if (!cambios.length) { this.toast('Sin cambios.'); return; }
        this.guardarCambios(cambios);
        this.renderCalendario();
        this.renderTrabajadores();
        this.renderObras();
        const n = Object.values(L.marcas).filter(Boolean).length;
        this.toast(`Lista guardada: ${n} ${n === 1 ? 'presente' : 'presentes'} el ${dayjs(f).format('D MMM')}`, () => {
            previo.forEach(([, m, tId, fecha, antes]) => {
                if (antes) {
                    if (!state.asistencia[m]) state.asistencia[m] = {};
                    if (!state.asistencia[m][tId]) state.asistencia[m][tId] = {};
                    state.asistencia[m][tId][fecha] = antes;
                } else if (state.asistencia[m] && state.asistencia[m][tId]) {
                    delete state.asistencia[m][tId][fecha];
                }
            });
            this.guardarCambios(previo);
            this.renderCalendario();
            this.renderTrabajadores();
            this.renderObras();
            this.toast('Lista deshecha.');
        });
    },

    // --- Asistencia Masiva ---
    abrirModalAsistenciaMasiva: function() {
        const selectObra = document.getElementById('select-obra-masiva');
        selectObra.innerHTML = '<option value="">Seleccione una faena...</option>';
        state.obras.filter(o => o.estado === 'Activa').forEach(o => {
            const opt = document.createElement('option');
            opt.value = o.id;
            opt.innerText = o.nombre;
            selectObra.appendChild(opt);
        });

        // Llenar lista de trabajadores
        const listaCont = document.getElementById('lista-trabajadores-masiva');
        listaCont.innerHTML = '';

        const activosMasivo = this.trabajadoresActivos();
        if (activosMasivo.length === 0) {
            listaCont.innerHTML = '<p class="empty-state">No hay trabajadores activos.</p>';
        } else {
            activosMasivo.forEach(t => {
                const label = document.createElement('label');
                label.className = 'checkbox-item';
                label.innerHTML = `
                    <input type="checkbox" class="chk-trabajador-masiva" value="${esc(t.id)}" onchange="app.actualizarResumenMasivo()">
                    <span>${esc(t.nombre)} <small>${esc(t.especialidad)}</small></span>
                `;
                listaCont.appendChild(label);
            });
        }

        this.abrirModal('modal-asistencia-masiva');

        // Valores por defecto (después de abrirModal)
        const pincel = this.pincelValido();
        if (pincel && pincel !== PINCEL_BORRAR) selectObra.value = pincel;
        const chkOmitir = document.getElementById('chk-masiva-omitir');
        const chkRespetar = document.getElementById('chk-masiva-respetar');
        if (chkOmitir) chkOmitir.checked = true;
        if (chkRespetar) chkRespetar.checked = true;
        if (state.currentTrabajadorAsistencia) {
            const chk = listaCont.querySelector(`.chk-trabajador-masiva[value="${state.currentTrabajadorAsistencia}"]`);
            if (chk) chk.checked = true;
        }
        this.rangoMasivo('hoy');
    },

    // Atajos de fechas del ingreso masivo
    rangoMasivo: function(tipo) {
        const hoy = dayjs();
        const lunes = hoy.subtract((hoy.day() + 6) % 7, 'day');
        let desde = hoy, hasta = hoy;
        if (tipo === 'ayer') { desde = hasta = hoy.subtract(1, 'day'); }
        if (tipo === 'semana') { desde = lunes; hasta = lunes.add(5, 'day'); }
        if (tipo === 'semana-pasada') { desde = lunes.subtract(7, 'day'); hasta = lunes.subtract(2, 'day'); }
        if (tipo === 'mes') { desde = state.currentMesAsistencia.startOf('month'); hasta = state.currentMesAsistencia.endOf('month'); }
        document.getElementById('fecha-masiva-desde').value = desde.format('YYYY-MM-DD');
        document.getElementById('fecha-masiva-hasta').value = hasta.format('YYYY-MM-DD');
        document.querySelectorAll('#rango-masivo-chips .mini-chip').forEach(c => c.classList.toggle('activo', c.dataset.rango === tipo));
        this.actualizarResumenMasivo();
    },

    marcarTodosMasiva: function(valor) {
        document.querySelectorAll('.chk-trabajador-masiva').forEach(c => { c.checked = valor; });
        this.actualizarResumenMasivo();
    },

    // Fechas que realmente se van a ingresar según el rango y las opciones marcadas
    fechasMasivas: function() {
        const desde = document.getElementById('fecha-masiva-desde').value;
        const hasta = document.getElementById('fecha-masiva-hasta').value;
        if (!desde || !hasta || hasta < desde) return [];
        const chk = document.getElementById('chk-masiva-omitir');
        const omitir = chk ? chk.checked : false;
        const out = [];
        let d = dayjs(desde);
        const fin = dayjs(hasta);
        let guard = 0;
        while ((d.isBefore(fin) || d.isSame(fin, 'day')) && guard++ < 400) {
            const f = d.format('YYYY-MM-DD');
            if (!omitir || (d.day() !== 0 && !feriadoDe(f))) out.push(f);
            d = d.add(1, 'day');
        }
        return out;
    },

    actualizarResumenMasivo: function() {
        const el = document.getElementById('resumen-masivo');
        if (!el) return;
        const nDias = this.fechasMasivas().length;
        const nTrab = document.querySelectorAll('.chk-trabajador-masiva:checked').length;
        el.innerText = `${nDias} ${nDias === 1 ? 'día' : 'días'} × ${nTrab} ${nTrab === 1 ? 'trabajador' : 'trabajadores'} = ${nDias * nTrab} jornadas`;
    },

    guardarAsistenciaMasiva: function() {
        const fechaDesdeStr = document.getElementById('fecha-masiva-desde').value;
        const fechaHastaStr = document.getElementById('fecha-masiva-hasta').value;
        const obraId = document.getElementById('select-obra-masiva').value;

        if (!fechaDesdeStr || !fechaHastaStr) {
            alert('Por favor selecciona el rango de fechas (Desde y Hasta).');
            return;
        }
        if (fechaHastaStr < fechaDesdeStr) {
            alert('La fecha "Hasta" no puede ser anterior a la fecha "Desde".');
            return;
        }
        if (!obraId) {
            alert('Por favor selecciona una faena.');
            return;
        }
        const checkboxes = document.querySelectorAll('.chk-trabajador-masiva:checked');
        if (checkboxes.length === 0) {
            alert('Por favor selecciona al menos un trabajador.');
            return;
        }
        if (db && !cloudReady && Date.now() - inicioApp < 5000) {
            this.toast('Sincronizando datos… intenta de nuevo en un segundo.');
            return;
        }

        const fechas = this.fechasMasivas();
        const chkRespetar = document.getElementById('chk-masiva-respetar');
        const respetar = chkRespetar ? chkRespetar.checked : false;
        const previo = []; // para deshacer
        let jornadas = 0;

        fechas.forEach(fechaStr => {
            const mesKey = fechaStr.slice(0, 7);
            checkboxes.forEach(chk => {
                const tId = chk.value;
                const actual = ((state.asistencia[mesKey] || {})[tId] || {})[fechaStr] || null;
                if (respetar && actual) return;
                if (actual === obraId) return;
                previo.push([mesKey, tId, fechaStr, actual]);
                if (!state.asistencia[mesKey]) state.asistencia[mesKey] = {};
                if (!state.asistencia[mesKey][tId]) state.asistencia[mesKey][tId] = {};
                state.asistencia[mesKey][tId][fechaStr] = obraId;
                jornadas++;
            });
        });

        this.cerrarModal('modal-asistencia-masiva');
        if (jornadas === 0) {
            this.toast('No había días nuevos que ingresar en ese rango.');
            return;
        }

        this.guardarCambios(previo.map(([mesKey, tId, fechaStr]) => ['asistencia', mesKey, tId, fechaStr, obraId]));
        this.renderCalendario();

        this.toast(`${jornadas} ${jornadas === 1 ? 'jornada ingresada' : 'jornadas ingresadas'} (${checkboxes.length} trab.)`, () => {
            previo.forEach(([mesKey, tId, fechaStr, antes]) => {
                if (!state.asistencia[mesKey] || !state.asistencia[mesKey][tId]) return;
                if (antes) state.asistencia[mesKey][tId][fechaStr] = antes;
                else delete state.asistencia[mesKey][tId][fechaStr];
            });
            this.guardarCambios(previo.map(([mesKey, tId, fechaStr, antes]) => ['asistencia', mesKey, tId, fechaStr, antes]));
            this.renderCalendario();
            this.toast('Ingreso masivo deshecho.');
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Error JS:', msg, 'línea', lineNo, error);
    return false;
};

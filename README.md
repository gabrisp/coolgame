# coolgame

Juegos propios para cool-slides, presentaciones en directo que la sala contesta desde el móvil. Un juego es HTML, CSS y JavaScript en un archivo `.coolgame`: lo importas en **Biblioteca → Juegos**, lo metes en una presentación y cada persona lo juega en su móvil. Puede ser cualquier cosa: una diana, un quiz con tu estilo, un laberinto donde ves a los demás moverte.

Este repositorio tiene el formato, la API de mensajes, una página para probar juegos sin la app y dos ejemplos listos para importar.

| Carpeta / archivo | Qué es |
|---|---|
| `examples/diana` | Un jugador: toca el círculo tantas veces como puedas. Enseña `start`, `finish` y `end`, y manda tus aciertos a los demás |
| `examples/laberinto` | Multijugador: todos en el mismo laberinto (sale de la semilla), cada uno ve a los demás. Gana quien sale antes |
| `dist/*.coolgame` | Los ejemplos ya empaquetados: descárgalos e impórtalos tal cual |
| `pack.mjs` | Empaqueta una carpeta en un `.coolgame` (Node, sin dependencias) |
| `probar.html` | Abre un `.coolgame` igual que la app (mismo sandbox, mismos mensajes) para probarlo en el ordenador |

## Empezar

1. Copia `examples/diana` a una carpeta nueva y cambia `id` y `name` en `coolgame.json`.
2. Programa en `index.html`, `style.css` y `game.js` como en cualquier página.
3. Abre `probar.html` en el navegador y elige tu `.coolgame` para probarlo.
4. Empaqueta: `node pack.mjs mi-carpeta` → `dist/<id>.coolgame`.
5. En la app: Biblioteca → Juegos → «Importar .coolgame». Luego, en el editor, «Biblioteca» → tu juego lo añade como diapositiva.

## Dónde corre y qué no puede hacer

- Corre **sólo en el navegador** de cada jugador, en un `<iframe sandbox="allow-scripts">` sin `allow-same-origin`: sin cookies, sin `localStorage`, sin acceso a la app ni a la página que lo contiene.
- Una CSP bloquea **toda la red**: nada de `fetch`, CDNs, fuentes o imágenes de fuera. Lo que necesites va dentro: imágenes, fuentes y sonidos como `data:` URL.
- Sin formularios, ventanas emergentes ni navegación de la página de arriba.
- El servidor nunca ejecuta tu código. La puntuación la manda el móvil y **no se comprueba**: la clasificación la marca como «sin verificar».

## Formato `coolgame/1`

Un JSON:

```json
{
  "format": "coolgame/1",
  "id": "diana",
  "name": "Diana",
  "instructions": "Toca el círculo tantas veces como puedas.",
  "modes": ["solo"],
  "entry": "index.html",
  "files": {
    "index.html": "<!doctype html>…",
    "style.css": "…",
    "game.js": "…"
  }
}
```

| Campo | Regla |
|---|---|
| `format` | `"coolgame/1"` |
| `id` | 1 a 40 letras minúsculas, números o guiones |
| `name` | 1 a 80 caracteres |
| `instructions` | opcional, hasta 400 caracteres. Salen en la sala de espera |
| `modes` | `["solo"]`: todos juegan a la vez, cada uno con su puntuación |
| `entry` | el `.html` de `files` que se abre. Por defecto `index.html` |
| `files` | hasta 20 archivos de texto, 150 000 caracteres en total. Rutas relativas, sin `..` ni `/` al principio |

También se acepta un ZIP con `coolgame.json` (todo menos `files`) y los archivos al lado.

Los `<script src="game.js"></script>` y `<link rel="stylesheet" href="style.css">` que apuntan a archivos del juego se meten dentro de la página al cargarla. Cualquier otra referencia (imágenes por ruta, `import` de módulos) no carga: usa `data:` URL o pon el código en los scripts.

## API de mensajes

El juego habla con la app sólo con `postMessage`.

Del juego a la app, siempre `parent.postMessage(mensaje, '*')`:

| Mensaje | Cuándo |
|---|---|
| `{ type: 'ready' }` | En cuanto cargue. La app contesta con `start` |
| `{ type: 'send', data }` | Multijugador: `data` (cualquier JSON, hasta 2 KB) llega a los demás jugadores de la ronda |
| `{ type: 'finish', score }` | Una vez, con un número finito. **Mayor es mejor**. Si lo tuyo es «menos tiempo», conviértelo (por ejemplo `1000 - décimas`) |

De la app al juego, con `addEventListener('message', (e) => { const m = e.data; … })`:

| Mensaje | Qué trae |
|---|---|
| `{ type: 'start', seed, config, me, players }` | Empieza la ronda. `seed` es igual para todos: úsalo para generar el mismo nivel en cada móvil. `config.duration` son los segundos de la ronda. `me` es tu id; `players`, la lista `{ id, name }` de quien juega |
| `{ type: 'message', from, data }` | Lo que otro jugador mandó con `send`. `from` es su id |
| `{ type: 'end' }` | Queda poco más de un segundo: manda `finish` ya. Lo que no llegue a tiempo no puntúa |

### Multijugador

- Los mensajes pasan por el servidor sin guardarse y sólo llegan a los jugadores de la misma ronda.
- Caben unos **4 por segundo** por móvil. Si mandas más, sólo sale el último de cada tanda: manda siempre el estado completo (`{ x, y }`, `{ hits }`), nunca diferencias.
- No hay servidor que decida quién tiene razón: cada móvil lleva su partida y enseña lo que le cuentan los demás.

### Plantilla mínima

```html
<!doctype html>
<p id="info">Esperando…</p>
<button id="b" hidden>¡Pulsa!</button>
<script>
  let n = 0, done = false;
  const finish = () => { if (!done) { done = true; parent.postMessage({ type: 'finish', score: n }, '*'); } };
  b.onclick = () => { n++; info.textContent = n; parent.postMessage({ type: 'send', data: { n } }, '*'); };
  addEventListener('message', (e) => {
    const m = e.data || {};
    if (m.type === 'start') { b.hidden = false; setTimeout(finish, 10000); }
    if (m.type === 'message') info.textContent = n + ' (otro: ' + m.data.n + ')';
    if (m.type === 'end') finish();
  });
  parent.postMessage({ type: 'ready' }, '*');
</script>
```

## Consejos

- El iframe puede no tener tamaño hasta que se ve: coloca las cosas con porcentajes o recalcula en `resize`.
- Prueba con el móvil en vertical: el juego ocupa el ancho de la pantalla y unos dos tercios del alto.
- Si alguien recarga a mitad de ronda, el juego empieza de cero para esa persona.

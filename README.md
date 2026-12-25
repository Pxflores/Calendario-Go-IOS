# Calendario GO

Widgets de Pokémon GO en español para iPhone, con [Scriptable](https://apps.apple.com/es/app/scriptable/id1405459188) (gratis, iOS 17 o posterior). No necesitan Mac ni firma, y no caducan. Es un proyecto personal, independiente de Mi Calendario (Windows). No es oficial ni tiene relación con Niantic, Scopely o The Pokémon Company.

**Estado: probado con Node; pendiente de probar en el iPhone** (véase `PROJECT_STATE.md`).

## Widgets

| Parámetro | Muestra | Tamaños |
| --- | --- | --- |
| `actual` | Evento activo y tiempo restante; si no hay, el siguiente | Pequeño, mediano |
| `proximos` | Siguientes eventos con fecha y hora | Pequeño, mediano, grande |
| `incursiones` | Jefes legendario, mega y oscuro vigentes | Pequeño, mediano |
| `bloqueo` | Próximo evento | Pantalla de bloqueo: rectangular, circular y en línea |

Al abrir el script en Scriptable, o al tocar un widget, aparece un calendario mensual con puntos de color por tipo. Al tocar un día se ven sus eventos e incursiones, con los PC del 100 % de los jefes actuales (nivel 20 y, con clima a favor, 25); al tocar un evento se abre su página de Leek Duck.

## Instalar

1. Instala **Scriptable** desde la App Store y ábrela una vez.
2. Pasa el script al iPhone de una de estas formas:
   - **iCloud**: en el PC, entra en [icloud.com](https://www.icloud.com/iclouddrive), abre la carpeta **Scriptable** y sube `Scriptable/CalendarioGO.js`. Necesita iCloud Drive activado en el iPhone.
   - **Desde Safari**: abre [el archivo en GitHub](https://raw.githubusercontent.com/Pxflores/Calendario-Go-IOS/main/Scriptable/CalendarioGO.js), selecciona todo y cópialo. En Scriptable pulsa **+**, pégalo y ponle el nombre `CalendarioGO`.
3. Ejecuta el script una vez: debe aparecer el calendario.

Para actualizarlo, sustituye el archivo o su contenido. Los widgets ya colocados siguen funcionando.

### Pantalla de inicio

1. Mantén pulsado un hueco, toca **Editar → Añadir widget**, busca **Scriptable** y elige el tamaño.
2. Mantén pulsado el widget y toca **Editar widget**.
3. En **Script** elige `CalendarioGO` y en **Parameter** escribe `actual`, `proximos` o `incursiones`.

### Pantalla de bloqueo

1. Mantén pulsada la pantalla de bloqueo y toca **Personalizar → Pantalla bloqueada**.
2. Toca la zona de widgets bajo la hora (rectangular o circular) o la línea de la fecha (en línea) y elige **Scriptable**.
3. Toca el widget añadido y elige `CalendarioGO` en **Script**. El parámetro `bloqueo` es opcional.

## Funcionamiento

- Las horas sin zona de la fuente son hora local del jugador y se interpretan en la zona del iPhone. Los presenciales se convierten a esa zona y se omiten si no tienen hora exacta. Los nombres llegan en inglés.
- Si falla la red se muestran los últimos datos guardados, con el aviso «sin red» en los widgets de la pantalla de inicio.
- iOS decide cuándo refresca cada widget y puede retrasarse. La cuenta del tiempo restante avanza sola.

## Pruebas

```
node --test Scriptable/tests/calendario.test.js
```

## Alternativa: app nativa

Necesita iOS 18 o posterior. **Nunca se ha compilado ni probado.**

### Qué incluye

- **Agenda**: lo que está activo, con el tiempo restante, y lo próximo.
- **Calendario**: mes con puntos de color por tipo y los eventos del día elegido.
- **Incursiones**: jefes y pases vigentes y siguientes.
- **Widgets**: Evento actual (pequeño, mediano), Próximos eventos (pequeño, mediano, grande), Incursiones (pequeño, mediano) y Próximo evento (pantalla de bloqueo).

Las horas sin zona de la fuente son hora local del jugador y se interpretan en la zona del iPhone. Los eventos presenciales se convierten a esa misma zona. Los nombres llegan en inglés.

### Compilar (sin Mac)

En GitHub, **Actions → Compilar IPA → Run workflow** ejecuta `.github/workflows/build.yml` en un Mac: pasa las pruebas, compila y deja `CalendarioGO.ipa` sin firmar en **Actions → última ejecución → Artifacts**. El artefacto se descarga dentro de un `.zip`.

En un repositorio privado del plan gratuito, los minutos de macOS cuentan por 10: los 2.000 mensuales equivalen a unos 200.

### Instalar desde Windows con cuenta gratuita

1. Instala un firmador, como AltStore o Sideloadly, y los componentes de Apple que te pida.
2. Conecta el iPhone por USB y acepta **Confiar**.
3. Abre el `.ipa` con el firmador e inicia sesión con tu Apple ID. Es una herramienta de terceros: conviene usar un Apple ID secundario. En Sideloadly, **no** marques la opción de quitar las extensiones: borraría los widgets.
4. En el iPhone, activa **Ajustes → Privacidad y seguridad → Modo de desarrollador** y confía en el certificado en **Ajustes → General → VPN y gestión de dispositivos**.
5. Abre la app una vez. Después, mantén pulsada la pantalla de inicio y añade los widgets.

La firma gratuita caduca a los 7 días: hay que volver a firmar la app.

## Datos

[ScrapedDuck](https://github.com/bigfoott/ScrapedDuck), a partir de [Leek Duck](https://leekduck.com). Sus condiciones piden atribución y no admiten publicidad ni muro de pago. Las imágenes se guardan solo en la caché del iPhone. Para publicar la app en la App Store habría que revisar antes los derechos de imágenes y marcas.

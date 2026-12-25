# Estado del proyecto

Actualizado el 25 de diciembre de 2026.

## Decisiones

- Usuario: iPhone 16, sin Mac, cuenta gratuita de Apple. Widgets pedidos: evento actual, próximos eventos, incursiones y pantalla de bloqueo.
- **25-12-2026: Scriptable en lugar de la app nativa.** No necesita Mac, compilación ni firma, y no caduca a los 7 días. Coste: depende de una app de terceros, y el diseño de los widgets es más limitado. El código Swift se conserva como alternativa; nunca se ha compilado.
- Al abrir el script se muestra un calendario mensual, no una lista (petición del usuario). Es una página HTML en `WebView`: `Core` calcula los días y la página solo muestra u oculta.
- El repositorio público `Pxflores/Calendario-Go-IOS` guarda el código y puede servir para llevar el script al iPhone. Lo que evita firmar es Scriptable, no el repositorio.
- La compilación Swift en GitHub Actions pasa a ser manual, para no gastar minutos de macOS en cada subida.
- Mismos tipos de evento que Mi Calendario; se omiten liga, investigaciones y presenciales sin hora fiable.
- Solo app nativa: sin App Groups, porque con cuenta gratuita no están garantizados al firmar desde Windows.

- PC del 100 % de los jefes: salen de `raids.json`, también de ScrapedDuck, que solo publica los jefes actuales; los futuros aparecen sin PC hasta entonces. El 25-12-2026 los 16 coincidían con el cálculo a partir de las estadísticas base. Si un jefe no se identifica con seguridad (Pokédex, tipo y forma), no se muestra.
- Descartado un mod de Pokémon GO (tiros automáticos, IV en pantalla): incumple las normas del juego.

### Diferencias del script con `Core` en Swift

- El widget de incursiones no incluye el Pase GO.
- Una hora inexistente por el cambio de hora se adelanta (2:30 → 3:30).
- Las descargas de los widgets esperan 6 s por intento, no 12, porque iOS limita su tiempo de ejecución.
- Scriptable no admite varias entradas por adelantado: el widget pide refresco en el siguiente inicio o fin, a medianoche o a las 4 horas (30 minutos tras un fallo). iOS decide el momento real.

## Hecho

- `Scriptable/CalendarioGO.js`, con los cuatro widgets y el calendario. 36 pruebas con Node superadas, incluida la ejecución completa con la API de Scriptable simulada, y una pasada con los datos reales del 25-12-2026. El calendario se revisó en Edge a 393 px de ancho.
- Tamaños de la pantalla de bloqueo confirmados en la documentación: `accessoryRectangular`, `accessoryInline` y `accessoryCircular`. `docs.scriptable.app` daba 404 ese día; se consultó la [copia del 16-11-2026](https://web.archive.org/web/20261116131714/https://docs.scriptable.app/config/) y los tipos de `@types/scriptable-ios`.

- En el iPhone, el usuario ha confirmado que el calendario se ve bien. Los widgets solo se han revisado con un dibujo aproximado en Edge.

## Siguiente

1. Revisar los widgets en el iPhone: aspecto, textos cortados, imágenes y refrescos.
2. Ideas: favoritos, ocultar tipos, avisos, nombres en español.

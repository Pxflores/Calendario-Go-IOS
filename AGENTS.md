# Calendario GO

Widgets de Pokémon GO para uso personal en un iPhone 16. Interfaz en español; código en inglés.

La versión en uso es el script de Scriptable. La app nativa (SwiftUI + WidgetKit) se conserva como alternativa y nunca se ha compilado: no la borres.

## Scriptable

- `Scriptable/CalendarioGO.js`: un único archivo. `Core` contiene toda la lógica, sin API de Scriptable; debajo va la interfaz.
- Pruebas: `node --test Scriptable/tests/calendario.test.js`. La lógica nueva va en `Core`, con pruebas.
- Scriptable no tiene `URL`, `fetch` ni `setTimeout`. `scriptable-mock.js` falla si se usa un miembro ausente de la API; antes de añadir uno, compruébalo en la documentación.
- Las pruebas no verifican el aspecto, los refrescos ni la memoria en iOS: eso solo se comprueba en el iPhone.
- Las reglas de los eventos son las de `Core/Sources/CalendarioCore`. Si cambias una, anótalo en `PROJECT_STATE.md`.

## App nativa

- `Core/`: paquete Swift con datos, consultas y caché, sin interfaz.
- `App/`, `Widgets/`, `Shared/`: interfaz. `project.yml` genera el proyecto de Xcode con XcodeGen; no se versiona `.xcodeproj`.
- En Windows no se puede compilar: la verificación es la ejecución manual de GitHub Actions. No declares algo compilado o probado sin ella.
- No uses App Groups ni otras capacidades que dependan de una cuenta de pago.

## Siempre

- No inventes datos: un evento presencial sin hora fiable se omite.
- `bigfoott/PoGOEvents` es AGPL-3.0: sirve para comparar, no para copiar código.
- No subas nada a GitHub ni hagas commits sin preguntar.

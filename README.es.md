<h1 align="center">
  <img src="docs/images/readme-logo-black-rounded.svg" width="64" alt="太极-dsh" valign="middle" />
  太极-dsh
</h1>

<p align="center">
  <strong>太极-dsh</strong> es una aplicación Agent de escritorio multiplataforma mantenida por 陌上网络 sobre DeepSeek Harness.<br />
  Sitio web：<a href="https://moshangwangluo.com">moshangwangluo.com</a> ·
  Código：<a href="https://github.com/moshstudio/taichi-dsh">github.com/moshstudio/taichi-dsh</a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ru.md">Русский</a> · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licencia: MIT" src="https://img.shields.io/badge/License-MIT-171513.svg" /></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-171513.svg" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-171513.svg" />
</p>

Basada en DeepSeek Harness, con cuenta y puerta de enlace de modelos, mercado de plugins, estudio de imagen y vídeo, plantillas de Word / Excel / PPT, búsqueda web, recuperación de inicio y Workbench.

## Descarga y actualizaciones

Las instalaciones de macOS y Windows buscan actualizaciones automáticamente. Una versión puede abrirse primero a un porcentaje de instalaciones y después a todas.

En Windows, la aplicación descarga el instalador y reinicia solo después de tu consentimiento. En macOS abre el enlace de descarga y no sustituye la aplicación en el sitio. Los instaladores publicados también se adjuntan a [GitHub Releases](https://github.com/moshstudio/taichi-dsh/releases). Usa [Issues](https://github.com/moshstudio/taichi-dsh/issues) para errores y contribuciones.

## Qué añade 太极-dsh

DeepSeek Harness proporciona el Agent Runtime, la Web UI y el acceso básico a modelos. 太极-dsh añade:

- **Cuenta y puerta de enlace**: inicia sesión con una cuenta 太极 y conecta la puerta de enlace de modelos. La página oficial de cuenta permanece desactivada.
- **Mercado de plugins**: `taichi-dshmarket` explora, instala, actualiza y activa o desactiva plugins. El catálogo lo proporciona la puerta de enlace 太极. Está adaptado de [dsh-market](https://github.com/dsh-market/dsh-market) v1.77.1 y puede convivir con el paquete comunitario del mismo origen.
- **Imagen y vídeo**: texto a imagen, imagen a imagen, texto a vídeo e imagen a vídeo, además de lienzo infinito, galería, plantillas de prompt, conjuntos de comercio y prueba de ropa.
- **Búsqueda web**: búsqueda y descarga a través de la puerta de enlace 太极.
- **Plantillas de Office**: plantillas nativas de Word, libros de ejemplo de Excel y plantillas PPT editables para crear DOCX, XLSX y PPTX. Python y las dependencias de Office vienen incluidos.
- **Recuperación**: diagnósticos de inicio e interfaz, recuperación guiada, Modo seguro y un Agent de reparación, pensados para conservar sesiones y ajustes.
- **Workbench**: explorar, instalar desde el mercado o importar en local y abrir aplicaciones que reutilizan las conversaciones de Harness.
- **Preset portátiles**: importar y exportar [paquetes `.dshpreset`](docs/preset-packages.md), con comprobación de conflictos y avisos de confianza.
- **Teléfono**: emparejar desde la barra lateral y continuar la sesión por LAN o por un túnel público opcional.
- **Experiencia nativa**: arranque y cierre de Harness, selector de carpetas del sistema, menús y ventanas nativos, conservación de datos y búsqueda automática de actualizaciones.

## Suite Office

Elige un modo Word, Excel o PPT, una plantilla y los materiales para que el Agent cree archivos editables.

- **Word**: conserva el diseño y los estilos nativos para avisos, actas e informes, con salida DOCX.
- **Excel**: organiza datos, análisis y gráficos a partir de libros de ejemplo, con salida XLSX.
- **PPT**: **16 plantillas integradas y 192 diseños**, salida PPTX editable e importación de plantillas personales. Las vistas previas integradas están en inglés y hay fuentes en chino. El idioma de la vista previa no determina el resultado.

Python y las dependencias de Office vienen incluidos. Las instrucciones del modo de plantillas PPT solo se aplican cuando está activado en la sesión actual. El Modo seguro no carga Office ni PPT.

## Workbench

Workbench combina interfaces de negocio con conversaciones del Agent.

Explora, marca como favoritas e instala aplicaciones del mercado, o importa un Workbench local. Tras instalar o actualizar, reinicia cuando se indique. Quitar un Workbench conserva las sesiones y los archivos del proyecto.

## Acceso desde el teléfono

Con la barra lateral abierta, elige **Conectar teléfono** para abrir el emparejamiento y escanear el QR. Cuando ya hay un teléfono, el mismo control pasa a **Administrar conexión del teléfono**. En Windows también puedes elegir **Conectar teléfono…** en el menú **Aplicación** de la barra de título. El menú **太极-dsh** de macOS no incluye esta entrada.

- Por Wi-Fi, escanear conecta de inmediato.
- Por el túnel de internet, introduce la contraseña de 6 dígitos que muestra el ordenador. Por defecto es temporal: 5 minutos y solo en memoria. Una contraseña duradera se crea solo si lo autorizas en la ventana de conexión.

Harness permanece en un puerto aleatorio de `127.0.0.1`. El acceso del teléfono usa un puente emparejado aparte. Cloudflare Quick Tunnel es la vía larga habitual. Pinggy gratuito es la reserva cuando Cloudflare no está disponible (por ejemplo, en China continental) y caduca en unos 60 minutos. Desconectar el teléfono en el escritorio invalida la sesión móvil.

Si Cloudflare no arranca, la aplicación prueba Pinggy. Si ya aparece el enlace de Cloudflare pero el teléfono no puede abrirlo, elige **Can’t open? Try another link**.

## Modo seguro y recuperación

Si un plugin de terceros impide el inicio o la visualización, 太极-dsh lo identifica con la evidencia del Runtime y del frontend y abre una recuperación guiada.

En macOS, elige **Reiniciar en modo seguro…** en el menú **太极-dsh**. En Windows, elige el mismo elemento en el menú **Aplicación** de la barra de título. El Modo seguro bloquea temporalmente los plugins externos y conserva el Agent, las sesiones, los modelos y los espacios de trabajo. Desactiva el plugin problemático y reinicia con normalidad. Desactivarlo no borra el plugin ni los datos.

La pantalla de recuperación busca actualizaciones compatibles. El Modo seguro también permite actualizar varios plugins a la vez.

Si no puedes abrir la interfaz normal, inicia la aplicación con `--safe-mode`. En macOS:

```sh
open -a "太极-dsh" --args --safe-mode
```

## Datos locales y seguridad

- Las sesiones y los ajustes se guardan localmente y se conservan al actualizar la aplicación.
- El navegador lateral integrado está aislado de los privilegios de la aplicación; los enlaces externos habituales se abren en el navegador del sistema.
- El teléfono se vincula con el QR; por internet también hace falta la contraseña del ordenador.
- Los archivos y comandos del Agent tienen controles de permisos. Aprueba las acciones sensibles e instala solo plugins de confianza.

## Plataformas compatibles

Los instaladores actuales no están firmados. Windows no verifica Authenticode. La integridad depende de HTTPS y del sha512 del feed genérico.

| Plataforma          | Distribución            | Estado                                |
| ------------------- | ----------------------- | ------------------------------------- |
| macOS Apple Silicon | DMG/ZIP                 | Compatible                            |
| macOS Intel         | DMG/ZIP                 | Compatible                            |
| Windows x64         | Instalador NSIS         | Compatible                            |
| Windows ARM64       | —                       | No compatible actualmente             |
| Linux x64           | deb, calificación local | No es un canal de publicación oficial |

Harness incluye dependencias nativas, así que cada instalador se compila en el sistema y la arquitectura correspondientes. La actualización automática y la reversión de la aplicación no están disponibles en Linux.

## Desarrollo y arquitectura

- [Guía de desarrollo](docs/development.md) — configuración, validación, parches y empaquetado nativo
- [Arquitectura](docs/architecture.md) — Runtime, datos, seguridad, recuperación, teléfono y actualizaciones
- [Guía de publicación](docs/release-runbook.md) — firma y controles de publicación
- [Formato de paquetes Preset](docs/preset-packages.md) — contrato de Agent Preset portátil

Antes de enviar cambios, ejecuta `npm test`, `npm run typecheck` y `npm run build`, y prueba el flujo afectado. No incluyas claves API reales en Issue, registros, capturas o datos de prueba.

## Licencia

太极-dsh se publica bajo la [licencia MIT](LICENSE) y lo mantiene 陌上网络.

DeepSeek Harness y sus dependencias siguen sujetos a sus licencias y políticas de marcas.

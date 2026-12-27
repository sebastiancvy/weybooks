# Weybooks

Crea tu año en libros a partir de Goodreads o de una lista manual. Genera tarjetas para redes sociales y comparte tu galería con un enlace corto.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sebastiancvy/weybooks)

Confirma el nombre del Worker y del repositorio de destino en Cloudflare. El proyecto declara el espacio de nombres `WEYBOOKS_KV` para que Cloudflare pueda crearlo durante la instalación. Usa un nombre distinto si ya tienes un repositorio llamado weybooks.

Cada enlace corto guarda en KV el resumen y sus imágenes hasta que elimines la clave correspondiente. Cualquiera con el enlace puede acceder a la galería. Conserva el mismo espacio KV en futuras actualizaciones.

Para añadir una portada de respaldo, guarda el JPG en `public/portadas/` con su ISBN como nombre de archivo. Solo se utiliza si los catálogos no proporcionan una imagen.

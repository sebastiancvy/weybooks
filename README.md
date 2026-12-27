# Weybooks

Crea tu año en libros a partir de Goodreads o de una lista manual. Genera tarjetas para redes sociales y comparte tu galería con un enlace corto.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sebastiancvy/weybooks)

Confirma el nombre del Worker y del repositorio de destino en Cloudflare. El proyecto declara el espacio de nombres `WEYBOOKS_KV` para que Cloudflare pueda crearlo durante la instalación. Usa un nombre distinto si ya tienes un repositorio llamado weybooks.

Cada enlace corto guarda en KV el resumen y sus imágenes hasta que elimines la clave correspondiente. Cualquiera con el enlace puede acceder a la galería. Conserva el mismo espacio KV en futuras actualizaciones.

## Portadas de respaldo en R2

En Cloudflare abre R2 Object Storage y selecciona el bucket privado `weybooks-portadas` de clase Standard. Sube los JPG directamente a la raíz con su ISBN de 10 o 13 dígitos, sin espacios ni guiones. Por ejemplo, `6073807457.jpg` y `9786073807456.jpg` corresponden a la misma edición. Basta un archivo, de hasta 8 MiB. Mantén ceros iniciales y la X final en mayúscula.

El Worker utiliza el binding `WEYBOOKS_COVERS`. En Workers se declara en wrangler.jsonc. En Pages añade ese binding del tipo R2 manualmente y vuelve a desplegar una vez. Los siguientes JPG se suben sin cambiar el código. Se consultan los catálogos primero, luego R2 y finalmente public/portadas. Cada JPG por ISBN se puede ver a través de la web. No guardes archivos privados en este bucket. Los fallos no se guardan en la caché de Cloudflare. Si reemplazas una imagen, la anterior podría seguir en caché hasta una hora. Los enlaces que ya incluyen una copia mantienen esa imagen.

La cuota gratuita de R2 Standard se comparte con otros buckets de la cuenta y el exceso genera cargos. Consulta los [precios de R2](https://developers.cloudflare.com/r2/pricing/).

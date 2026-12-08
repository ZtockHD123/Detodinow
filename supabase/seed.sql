-- Datos de DEMOSTRACIÓN para desarrollo local (cadenas, locales y precios ficticios).
-- Se cargan con `supabase db reset`. No usar en producción.

insert into public.cadenas (nombre, slug) values
  ('Mercado Demo Norte', 'mercado-demo-norte'),
  ('Súper Ejemplo', 'super-ejemplo'),
  ('Almacén de Prueba', 'almacen-de-prueba');

-- Locales alrededor de Providencia, Santiago (point(lng lat))
insert into public.locales (cadena_id, nombre, direccion, comuna, region, ubicacion) values
  (1, 'Mercado Demo Norte · Providencia', 'Av. Demo 1000', 'Providencia', 'Metropolitana', 'SRID=4326;POINT(-70.6115 -33.4263)'),
  (1, 'Mercado Demo Norte · Ñuñoa', 'Calle Ejemplo 2500', 'Ñuñoa', 'Metropolitana', 'SRID=4326;POINT(-70.5986 -33.4540)'),
  (2, 'Súper Ejemplo · Los Leones', 'Pasaje Prueba 150', 'Providencia', 'Metropolitana', 'SRID=4326;POINT(-70.6005 -33.4220)'),
  (2, 'Súper Ejemplo · Santiago Centro', 'Av. Ficticia 800', 'Santiago', 'Metropolitana', 'SRID=4326;POINT(-70.6483 -33.4378)'),
  (3, 'Almacén de Prueba', 'Calle Muestra 45', 'Providencia', 'Metropolitana', 'SRID=4326;POINT(-70.6170 -33.4300)');

insert into public.categorias (nombre, slug) values
  ('Lácteos', 'lacteos'),
  ('Despensa', 'despensa'),
  ('Panadería', 'panaderia'),
  ('Frutas y verduras', 'frutas-y-verduras'),
  ('Bebidas', 'bebidas');

insert into public.productos (ean, nombre, marca, categoria_id, contenido, unidad, sellos, slug) values
  ('7800000000011', 'Leche entera', 'Marca Demo', 1, 1, 'l', '{}', 'leche-entera-marca-demo-1-l'),
  ('7800000000028', 'Yogur natural', 'Marca Demo', 1, 125, 'g', '{alto_en_azucares}', 'yogur-natural-marca-demo-125-g'),
  ('7800000000035', 'Arroz grado 1', 'Granos Ejemplo', 2, 1, 'kg', '{}', 'arroz-grado-1-granos-ejemplo-1-kg'),
  ('7800000000042', 'Aceite vegetal', 'Granos Ejemplo', 2, 900, 'ml', '{}', 'aceite-vegetal-granos-ejemplo-900-ml'),
  ('7800000000059', 'Azúcar granulada', 'Dulce Prueba', 2, 1, 'kg', '{}', 'azucar-granulada-dulce-prueba-1-kg'),
  ('7800000000066', 'Pan de molde integral', 'Horno Demo', 3, 600, 'g', '{alto_en_sodio}', 'pan-de-molde-integral-horno-demo-600-g'),
  ('7800000000073', 'Bebida cola', 'Refresco Ejemplo', 5, 1.5, 'l', '{alto_en_azucares,alto_en_calorias}', 'bebida-cola-refresco-ejemplo-1-5-l'),
  ('7800000000080', 'Agua mineral sin gas', 'Fuente Demo', 5, 1.6, 'l', '{}', 'agua-mineral-sin-gas-fuente-demo-1-6-l');

-- Precios en CLP (ficticios)
insert into public.ofertas (local_id, producto_id, precio, precio_normal, fuente) values
  (1, 1, 1090, 1190, 'manual'), (2, 1, 1150, null, 'manual'), (3, 1, 990, null, 'manual'), (5, 1, 1250, null, 'manual'),
  (1, 2, 390, null, 'manual'), (3, 2, 350, 420, 'manual'),
  (1, 3, 1690, null, 'manual'), (2, 3, 1590, null, 'manual'), (4, 3, 1490, 1790, 'manual'), (5, 3, 1890, null, 'manual'),
  (1, 4, 2490, null, 'manual'), (3, 4, 2290, 2690, 'manual'),
  (2, 5, 1290, null, 'manual'), (3, 5, 1190, null, 'manual'), (4, 5, 1150, null, 'manual'),
  (1, 6, 2190, null, 'manual'), (5, 6, 2390, null, 'manual'),
  (1, 7, 1890, 2190, 'manual'), (2, 7, 1990, null, 'manual'), (3, 7, 1790, null, 'manual'),
  (3, 8, 790, null, 'manual'), (5, 8, 850, null, 'manual');

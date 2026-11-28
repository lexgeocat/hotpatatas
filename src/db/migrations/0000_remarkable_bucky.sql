CREATE TABLE `ajustes` (
	`clave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `categorias` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`color` text DEFAULT '#C4552D' NOT NULL,
	`icono` text DEFAULT 'folder' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categorias_nombre_unique` ON `categorias` (`nombre`);--> statement-breakpoint
CREATE TABLE `movimientos` (
	`id` text PRIMARY KEY NOT NULL,
	`producto_id` text NOT NULL,
	`tipo` text NOT NULL,
	`cantidad` real NOT NULL,
	`fecha` text NOT NULL,
	`costo_unitario_snapshot` real NOT NULL,
	`precio_venta_snapshot` real,
	`costo_total` real NOT NULL,
	`valor_total` real,
	`ganancia_total` real,
	`nota` text,
	`creado_en` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`producto_id`) REFERENCES `productos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_movimientos_fecha` ON `movimientos` (`fecha`);--> statement-breakpoint
CREATE INDEX `idx_movimientos_producto` ON `movimientos` (`producto_id`);--> statement-breakpoint
CREATE TABLE `productos` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`categoria_id` text NOT NULL,
	`codigo_barras` text,
	`unidad_venta` text DEFAULT 'unidad' NOT NULL,
	`modo_calculo` text DEFAULT 'unidades' NOT NULL,
	`precio_compra` real NOT NULL,
	`cantidad_compra` real,
	`tamano_porcion` real,
	`rendimiento_unidades` real DEFAULT 1 NOT NULL,
	`conversion_unidad` real DEFAULT 1 NOT NULL,
	`stock_actual` real DEFAULT 0 NOT NULL,
	`stock_minimo` real DEFAULT 0 NOT NULL,
	`precio_venta` real,
	`observaciones` text,
	`activo` integer DEFAULT true NOT NULL,
	`creado_en` text DEFAULT (datetime('now')) NOT NULL,
	`actualizado_en` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `productos_codigo_barras_unique` ON `productos` (`codigo_barras`);--> statement-breakpoint
CREATE INDEX `idx_productos_categoria` ON `productos` (`categoria_id`);--> statement-breakpoint
CREATE TABLE `unidades_medida` (
	`id` text PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unidades_medida_nombre_unique` ON `unidades_medida` (`nombre`);
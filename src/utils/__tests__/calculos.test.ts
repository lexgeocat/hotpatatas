import {
  redondear,
  parsearDecimal,
  rendimientoPorVolumen,
  unidadesDeVenta,
  costoUnitario,
  gananciaUnitaria,
  margenPct,
  calcularMargen,
  resumenMovimiento,
  stockDespuesDeSalida,
  salidaSuperaStock,
  stockDespuesDeEntrada,
  nivelMargen,
  formatearCosto,
  formatearBs,
  formatearNumero,
  formatearPct,
  formatoEditable,
} from '../calculos';

describe('calculos.ts — fórmulas puras (plan §5)', () => {
  describe('redondear', () => {
    it('redondea a 2 decimales por defecto', () => {
      expect(redondear(1.2345)).toBe(1.23);
      expect(redondear(1.2355)).toBe(1.24);
    });
    it('redondea a N decimales', () => {
      expect(redondear(0.4125, 4)).toBe(0.4125);
      expect(redondear(0.41255, 4)).toBe(0.4126);
    });
    it('maneja NaN/Infinity', () => {
      expect(redondear(NaN)).toBe(0);
      expect(redondear(Infinity)).toBe(0);
    });
  });

  describe('parsearDecimal', () => {
    it('acepta coma decimal', () => {
      expect(parsearDecimal('12,5')).toBe(12.5);
      expect(parsearDecimal('0,4125')).toBe(0.4125);
    });
    it('acepta punto decimal', () => {
      expect(parsearDecimal('12.5')).toBe(12.5);
    });
    it('ignora espacios', () => {
      expect(parsearDecimal(' 12,5 ')).toBe(12.5);
    });
    it('devuelve 0 en inválidos', () => {
      expect(parsearDecimal('abc')).toBe(0);
      expect(parsearDecimal('')).toBe(0);
      expect(parsearDecimal(null)).toBe(0);
      expect(parsearDecimal(undefined)).toBe(0);
    });
    it('pasa números tal cual', () => {
      expect(parsearDecimal(12.5)).toBe(12.5);
    });
  });

  describe('rendimientoPorVolumen', () => {
    it('calcula litros / porción', () => {
      expect(rendimientoPorVolumen(5, 0.5)).toBe(10);
      expect(rendimientoPorVolumen(10, 1)).toBe(10);
    });
    it('devuelve 0 si inválido', () => {
      expect(rendimientoPorVolumen(0, 0.5)).toBe(0);
      expect(rendimientoPorVolumen(5, 0)).toBe(0);
      expect(rendimientoPorVolumen(-1, 0.5)).toBe(0);
    });
  });

  describe('unidadesDeVenta', () => {
    it('modo volumen: cantidadCompra / tamanoPorcion', () => {
      expect(unidadesDeVenta({ modo: 'volumen', precioCompra: 100, cantidadCompra: 5, tamanoPorcion: 0.5 })).toBe(10);
    });
    it('modo unidades: rendimiento / conversion', () => {
      expect(unidadesDeVenta({ modo: 'unidades', precioCompra: 100, rendimientoUnidades: 100, conversionUnidad: 2 })).toBe(50);
    });
    it('conversionUnidad por defecto = 1', () => {
      expect(unidadesDeVenta({ modo: 'unidades', precioCompra: 100, rendimientoUnidades: 400 })).toBe(400);
    });
  });

  describe('costoUnitario (plan §5.1)', () => {
    it('unidades: precioCompra / (rendimiento / conversion)', () => {
      // 165 Bs / 400 platos = 0.4125
      const c = costoUnitario({ modo: 'unidades', precioCompra: 165, rendimientoUnidades: 400, conversionUnidad: 1 });
      expect(c).toBe(0.4125);
    });
    it('unidades con conversion 2 (guantes 100u / 2 = 50 pares): 48 / 50 = 0.96', () => {
      const c = costoUnitario({ modo: 'unidades', precioCompra: 48, rendimientoUnidades: 100, conversionUnidad: 2 });
      expect(c).toBe(0.96);
    });
    it('volumen: precioCompra / (cantidadCompra / tamanoPorcion)', () => {
      // Detergente: 135 Bs / (10 L / 0.5 L) = 135 / 20 = 6.75
      const c = costoUnitario({ modo: 'volumen', precioCompra: 135, cantidadCompra: 10, tamanoPorcion: 0.5 });
      expect(c).toBe(6.75);
    });
  });

  describe('gananciaUnitaria (plan §5.2)', () => {
    it('venta - costo', () => {
      expect(gananciaUnitaria(15, 13.5)).toBe(1.5);
      expect(gananciaUnitaria(2, 0.96)).toBe(1.04);
    });
  });

  describe('margenPct / calcularMargen (plan §5.2)', () => {
    it('margen = (ganancia / costo) * 100', () => {
      // ganancia 1.5, costo 13.5 => 11.1%
      expect(margenPct(1.5, 13.5)).toBe(11.1);
      // guantes: ganancia 1.04, costo 0.96 => 108.3%
      expect(calcularMargen(2, 0.96)).toBe(108.3);
    });
  });

  describe('resumenMovimiento (plan §5.3)', () => {
    it('entrada: solo costoTotal', () => {
      const r = resumenMovimiento(10, 13.5, null);
      expect(r.costoTotal).toBe(135);
      expect(r.valorTotal).toBeNull();
      expect(r.gananciaTotal).toBeNull();
    });
    it('salida con precio: costoTotal, valorTotal, gananciaTotal', () => {
      const r = resumenMovimiento(10, 13.5, 15);
      expect(r.costoTotal).toBe(135);
      expect(r.valorTotal).toBe(150);
      expect(r.gananciaTotal).toBe(15);
    });
  });

  describe('stock helpers', () => {
    it('stockDespuesDeSalida', () => {
      expect(stockDespuesDeSalida(100, 10)).toBe(90);
    });
    it('salidaSuperaStock tolerancia float', () => {
      expect(salidaSuperaStock(10, 10)).toBe(false);
      // 1e-9 tolerance: 10 + 1e-8 should exceed
      expect(salidaSuperaStock(10, 10.00000001)).toBe(true);
    });
    it('stockDespuesDeEntrada', () => {
      expect(stockDespuesDeEntrada(90, 10)).toBe(100);
    });
  });

  describe('nivelMargen (plan §9)', () => {
    it('ninguno si null', () => expect(nivelMargen(null)).toBe('ninguno'));
    it('alto >= 30', () => expect(nivelMargen(30)).toBe('alto'));
    it('medio >= 10', () => expect(nivelMargen(15)).toBe('medio'));
    it('bajo < 10', () => expect(nivelMargen(5)).toBe('bajo'));
  });

  describe('formateadores', () => {
    it('formatearCosto muestra 4 decimales si < 1', () => {
      expect(formatearCosto(0.4125)).toBe('Bs 0,4125');
      expect(formatearCosto(13.5)).toBe('Bs 13,50');
    });
    it('formatearBs siempre 2 decimales', () => {
      expect(formatearBs(15)).toBe('Bs 15,00');
      expect(formatearBs(1.5)).toBe('Bs 1,50');
    });
    it('formatearNumero', () => {
      expect(formatearNumero(10)).toBe('10,00');
      expect(formatearNumero(10.5)).toBe('10,50');
    });
    it('formatearPct', () => {
      expect(formatearPct(11.1)).toBe('11,1 %');
    });
    it('formatoEditable quita ceros finales y usa coma', () => {
      expect(formatoEditable(0.4125)).toBe('0,4125');
      expect(formatoEditable(13.5)).toBe('13,5');
      expect(formatoEditable(165)).toBe('165');
    });
  });
});
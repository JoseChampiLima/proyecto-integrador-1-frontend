import { cargarLogoPdf, encabezadoPdf, piePdf, VERDE_PDF, VERDE_CLARO_PDF } from '../../../core/services/formato-pdf';
import { formatDate } from '@angular/common';
import type { Dashboard } from '../../../core/models/dashboard.model';

type Celda = string | number;
type Columna = { titulo: string; ancho: number; formato?: string };

export function fechaReporte(valor?: Date, formato = 'dd/MM/yyyy'): string {
  return valor ? formatDate(valor, formato, 'en-US') : '';
}

export async function exportarExcel(
  nombre: string,
  columnas: Columna[],
  filas: Celda[][],
  resumen: Celda[][]
): Promise<void> {
  const { Workbook } = await import('exceljs');
  const libro = new Workbook();
  const detalle = libro.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 1 }] });
  detalle.columns = columnas.map(({ titulo, ancho, formato }) => ({
    header: titulo,
    width: ancho,
    style: formato ? { numFmt: formato } : undefined
  }));
  detalle.addRows(filas);
  detalle.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: detalle.rowCount, column: columnas.length }
  };

  const totales = libro.addWorksheet('Resumen');
  totales.columns = [{ header: 'Indicador', width: 38 }, { header: 'Valor', width: 24 }];
  totales.addRows(resumen);
  for (const hoja of [detalle, totales]) {
    const encabezado = hoja.getRow(1);
    encabezado.height = 23;
    encabezado.eachCell(celda => {
      celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D5C3A' } };
      celda.alignment = { vertical: 'middle' };
    });
  }

  const contenido = await libro.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([contenido], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre.toLowerCase() + '.xlsx';
  try {
    enlace.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function exportarDashboardPdf(data: Dashboard, desde: string, hasta: string): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logo = await cargarLogoPdf('assets/icons/logo.svg');
  const margen = 18;
  const ancho = 174;
  const verde = VERDE_PDF;
  const cantidad = new Intl.NumberFormat('es-PE');
  const moneda = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
  const periodo = 'Del ' + desde.split('-').reverse().join('/') +
    ' al ' + hasta.split('-').reverse().join('/');
  let y = 0;

  function encabezado(): void {
    encabezadoPdf(pdf, logo);
    pdf.setTextColor(verde).setFont('helvetica', 'bold').setFontSize(21);
    pdf.text('RESUMEN DE ACTIVIDAD', 105, 48, { align: 'center' });
    pdf.setFillColor(VERDE_CLARO_PDF).roundedRect(54, 52, 102, 9, 4, 4, 'F');
    pdf.setFont('helvetica', 'normal').setFontSize(11);
    pdf.text(periodo, 105, 58, { align: 'center' });
    y = 73;
  }

  function titulo(texto: string): void {
    pdf.setTextColor(verde).setFont('helvetica', 'bold').setFontSize(13);
    pdf.text(texto, margen, y);
    y += 9;
  }

  function desglose(texto: string, filas: { nombre: string; cantidad: number }[]): void {
    if (y > 245) {
      pdf.addPage();
      encabezado();
    }
    titulo(texto);
    const maximo = filas.reduce((max, fila) => Math.max(max, fila.cantidad), 1);
    if (!filas.length) {
      pdf.setTextColor('#34463d').setFont('helvetica', 'normal').setFontSize(10);
      pdf.text('Sin registros en el período.', margen, y);
      y += 14;
      return;
    }
    for (const fila of filas) {
      pdf.setFont('helvetica', 'normal').setFontSize(10);
      const lineas: string[] = pdf.splitTextToSize(fila.nombre, 118);
      const alto = lineas.length * 5 + 8;
      if (y + alto > 273) {
        pdf.addPage();
        encabezado();
        titulo(texto + ' (continuación)');
        pdf.setFont('helvetica', 'normal').setFontSize(10);
      }
      pdf.setTextColor('#34463d');
      pdf.text(lineas, margen, y);
      pdf.text(cantidad.format(fila.cantidad), margen + ancho, y, { align: 'right' });
      pdf.setFillColor('#e4eee9').rect(margen, y + lineas.length * 5 - 2, ancho, 2, 'F');
      if (fila.cantidad > 0) {
        pdf.setFillColor(verde).rect(margen, y + lineas.length * 5 - 2, ancho * fila.cantidad / maximo, 2, 'F');
      }
      y += alto;
    }
    y += 4;
  }

  encabezado();
  titulo('Indicadores del dashboard');
  const indicadores = [
    ['Reservas', cantidad.format(data.totalReservas)],
    ['Ingresos', moneda.format(data.totalIngresos).replace(/\s/g, ' ')],
    ['Clientes', cantidad.format(data.totalClientes)],
    ['Espacios', cantidad.format(data.totalEspacios)]
  ];
  indicadores.forEach(([etiqueta, valor], indice) => {
    const x = margen + (indice % 2) * 89;
    const filaY = y + Math.floor(indice / 2) * 22;
    pdf.setFillColor(VERDE_CLARO_PDF).roundedRect(x, filaY - 5, 85, 19, 2, 2, 'F');
    pdf.setTextColor('#34463d').setFont('helvetica', 'normal').setFontSize(9);
    pdf.text(etiqueta, x + 4, filaY + 1);
    pdf.setTextColor(verde).setFont('helvetica', 'bold').setFontSize(14);
    pdf.text(valor, x + 4, filaY + 10);
  });
  y += 48;
  desglose('Reservas por estado', (data.reservasPorEstado ?? []).map(e => ({
    nombre: e.estado,
    cantidad: e.cantidad
  })));
  desglose('Reservas por espacio', [...(data.reservasPorEspacio ?? [])]
    .sort((a, b) => b.cantidad - a.cantidad)
    .map(e => ({ nombre: e.espacio, cantidad: e.cantidad })));

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina);
    piePdf(pdf, pagina + ' / ' + paginas);
  }
  pdf.save('dashboard-' + desde + '-a-' + hasta + '.pdf');
}

import type { jsPDF } from 'jspdf';

export const VERDE_PDF = '#083D29';
export const VERDE_CLARO_PDF = '#E8F3EC';
const DORADO_PDF = '#D4AF37';

export function encabezadoPdf(doc: jsPDF, logo: string): void {
  const ancho = doc.internal.pageSize.getWidth();
  doc.setFillColor(VERDE_PDF).rect(0, 0, ancho, 34, 'F');
  doc.addImage(logo, 'PNG', 35, 5, 24, 24);
  doc.setTextColor('#FFFFFF').setFont('helvetica', 'bold').setFontSize(25);
  doc.text('LAWN TENNIS', 65, 15);
  doc.setFont('helvetica', 'normal').setFontSize(11);
  doc.text('C L U B   D E P O R T I V O', 66, 23);
  doc.setFillColor(DORADO_PDF).rect(0, 34, ancho, 1.5, 'F');
}

export function piePdf(doc: jsPDF, numeracion?: string): void {
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  doc.setDrawColor(DORADO_PDF).setLineWidth(0.5);
  doc.line(12, alto - 15, ancho - 12, alto - 15);
  doc.setFillColor(VERDE_PDF).rect(0, alto - 12, ancho, 12, 'F');
  doc.setTextColor('#FFFFFF').setFont('helvetica', 'bold').setFontSize(10);
  doc.text('LAWN TENNIS  ·  SISTEMA DE RESERVAS', ancho / 2, alto - 5, { align: 'center' });
  if (numeracion) {
    doc.setFont('helvetica', 'normal').setFontSize(9);
    doc.text(numeracion, ancho - 12, alto - 5, { align: 'right' });
  }
}

export function cargarLogoPdf(ruta: string): Promise<string> {

  return new Promise((resolve, reject) => {

    const imagen = new Image();

    imagen.onload = () => {

      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;

      const contexto = canvas.getContext('2d');

      if (!contexto) {
        reject(new Error('No se pudo procesar el logo.'));
        return;
      }

      contexto.drawImage(imagen, 0, 0, 300, 300);

      resolve(canvas.toDataURL('image/png'));
    };

    imagen.onerror = () => {
      reject(new Error('No se pudo cargar el logo.'));
    };

    imagen.src = ruta;
  });
}

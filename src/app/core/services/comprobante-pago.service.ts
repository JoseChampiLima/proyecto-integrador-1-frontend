
import { Injectable } from '@angular/core';
import { formatDate } from '@angular/common';
import { jsPDF } from 'jspdf';
import { Pago } from '../models/pago.model';

import { PerfilResponse } from '../interfaces/perfil-response.interface';
@Injectable({
  providedIn: 'root'
})
export class ComprobantePagoService {

  private readonly verde = '#083D29';
  private readonly verdeClaro = '#E8F3EC';
  private readonly dorado = '#D4AF37';
  private readonly gris = '#52635B';

  async generar(pago: Pago, cliente?: PerfilResponse): Promise<void> {

    if (pago.estado !== 'APROBADO' || !pago.idPago) {
      throw new Error('El pago debe estar aprobado.');
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const ancho = 210;
    const usuario = pago.reserva.usuario ?? cliente;

    const anio = pago.fechaPago
      ? formatDate(pago.fechaPago, 'yyyy', 'en-US')
      : new Date().getFullYear();

    const numeroComprobante =
      `CP-${anio}-${String(pago.idPago).padStart(6, '0')}`;

    const monto = Number(pago.monto).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    // ==========================================
    // ENCABEZADO INSTITUCIONAL
    // ==========================================

    doc.setFillColor(this.verde);
    doc.rect(0, 0, ancho, 34, 'F');

    // Logo original del proyecto
    const logo = await this.cargarLogo('assets/icons/logo.svg');
    doc.addImage(logo, 'PNG', 35, 5, 24, 24);

    doc.setTextColor('#FFFFFF');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(25);
    doc.text('LAWN TENNIS', 65, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('C L U B   D E P O R T I V O', 66, 23);

    // Línea dorada
    doc.setFillColor(this.dorado);
    doc.rect(0, 34, ancho, 1.5, 'F');

    // ==========================================
    // TÍTULO Y NÚMERO DEL COMPROBANTE
    // ==========================================

    doc.setTextColor(this.verde);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(21);

    doc.text('COMPROBANTE DE PAGO', 105, 48, {
      align: 'center'
    });

    doc.setFillColor('#DCE9E0');
    doc.roundedRect(65, 52, 80, 9, 4, 4, 'F');

    doc.setFontSize(12);
    doc.text(`N° ${numeroComprobante}`, 105, 58, {
      align: 'center'
    });

    // ==========================================
    // ESTADO DEL PAGO
    // ==========================================

    doc.setFillColor(this.verdeClaro);
    doc.roundedRect(25, 68, 160, 23, 4, 4, 'F');

    // Círculo de aprobación
    doc.setFillColor('#239B45');
    doc.circle(59, 76, 4, 'F');

    // Check blanco
    doc.setDrawColor('#FFFFFF');
    doc.setLineWidth(0.9);
    doc.line(57, 76, 58.5, 77.5);
    doc.line(58.5, 77.5, 61.5, 74.5);

    doc.setTextColor(this.verde);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('PAGO APROBADO', 68, 78);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      'Este comprobante confirma el pago de tu reserva.',
      105, 85, { align: 'center' }
    );

    // ==========================================
    // DATOS DEL CLIENTE
    // ==========================================

    let y = 98;

    y = this.dibujarSeccion(doc, 'Datos del cliente', y, [
      [
        'Cliente:',
        usuario
          ? `${usuario.nombres} ${usuario.apellidos}`
          : 'No disponible'
      ],
      ['Documento:', usuario?.dni ? `DNI ${usuario.dni}` : 'No disponible']
    ]);

    // ==========================================
    // DETALLE DE LA RESERVA
    // ==========================================

    y = this.dibujarSeccion(doc, 'Detalle de la reserva', y, [
      ['N° de reserva:', `#${pago.reserva.idReserva ?? '-'}`],
      ['Espacio deportivo:', pago.reserva.espacio.nombre],
      ['Fecha de la reserva:', this.formatearFecha(pago.reserva.fechaReserva)],
      [
        'Horario:',
        `${pago.reserva.horaInicio.slice(0, 5)} - ${pago.reserva.horaFin.slice(0, 5)}`
      ],
      ['Concepto:', 'Alquiler de cancha deportiva']
    ]);

    // ==========================================
    // INFORMACIÓN DEL PAGO
    // ==========================================

    y = this.dibujarSeccion(doc, 'Información del pago', y, [
      ['Método de pago:', pago.metodoPago.nombre],
      ['N° de operación:', pago.nroOperacion || '-'],
      ['Fecha y hora del pago:', this.formatearFecha(pago.fechaPago, true)],
      ['Validado por:', 'Administración']
    ]);

    // ==========================================
    // TOTAL PAGADO
    // ==========================================

    doc.setFillColor(this.verde);
    doc.roundedRect(12, y, 186, 16, 3, 3, 'F');

    doc.setTextColor('#FFFFFF');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('TOTAL PAGADO', 25, y + 10);

    doc.setFontSize(21);
    doc.text(`S/ ${monto}`, 188, y + 10.5, {
      align: 'right'
    });

    y += 24;

    // ==========================================
    // MENSAJE FINAL
    // ==========================================

    doc.setTextColor(this.verde);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('¡Gracias por tu preferencia!', 105, y, {
      align: 'center'
    });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(this.gris);
    doc.setFontSize(9);

    doc.text(
      'Comprobante generado electrónicamente por el sistema de reservas Lawn Tennis.',
      105, y + 6, { align: 'center' }
    );

    doc.text(
      'Constancia interna sin valor tributario.',
      105, y + 11, { align: 'center' }
    );

    // ==========================================
    // PIE DE PÁGINA
    // ==========================================

    doc.setDrawColor(this.dorado);
    doc.setLineWidth(0.5);
    doc.line(12, 282, 198, 282);

    doc.setFillColor(this.verde);
    doc.rect(0, 285, ancho, 12, 'F');

    doc.setTextColor('#FFFFFF');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');

    doc.text(
      'LAWN TENNIS  ·  SISTEMA DE RESERVAS',
      105, 292, { align: 'center' }
    );

    // Descargar archivo PDF
    doc.save(`Comprobante-${numeroComprobante}.pdf`);
  }

  // ==========================================
  // MÉTODO PARA DIBUJAR SECCIONES
  // ==========================================

  private dibujarSeccion(
    doc: jsPDF,
    titulo: string,
    y: number,
    datos: string[][]
  ): number {

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    const filas = datos.map(([etiqueta, valor]) => ({
      etiqueta,
      lineas: doc.splitTextToSize(String(valor), 110) as string[]
    }));

    const alto = 12 + filas.reduce(
      (total, fila) => total + Math.max(6, fila.lineas.length * 4 + 2),
      0
    );

    // Fondo y borde de la sección
    doc.setFillColor('#FAFCFA');
    doc.setDrawColor('#DCE5DF');
    doc.setLineWidth(0.3);
    doc.roundedRect(12, y, 186, alto, 3, 3, 'FD');

    // Encabezado de la sección
    doc.setFillColor('#E3ECE6');
    doc.roundedRect(12, y, 186, 9, 2, 2, 'F');

    doc.setTextColor(this.verde);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(titulo, 18, y + 6);

    let filaY = y + 14;

    filas.forEach(fila => {

      doc.setFontSize(10);
      doc.setTextColor('#202B25');

      doc.setFont('helvetica', 'bold');
      doc.text(fila.etiqueta, 18, filaY);

      doc.setFont('helvetica', 'normal');
      doc.text(fila.lineas, 78, filaY);

      filaY += Math.max(6, fila.lineas.length * 4 + 2);
    });

    return y + alto + 5;
  }

  // ==========================================
  // FORMATO DE FECHA
  // ==========================================

  private formatearFecha(
    fecha?: Date,
    incluirHora = false
  ): string {

    if (!fecha) return '-';

    return formatDate(
      fecha,
      incluirHora ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy',
      'en-US'
    );
  }

  // ==========================================
  // CONVERTIR LOGO SVG A PNG
  // ==========================================

  private cargarLogo(ruta: string): Promise<string> {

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
}

// RUTA src\app\features\admin\pages\pagos\pagos-list\pagos-list.component.ts

import { Component, OnInit, signal, computed } from '@angular/core';
import { exportarExcel, fechaReporte } from '../../reportes-admin';
import { DatePipe, DecimalPipe } from '@angular/common';
import { PagoService } from '../../../../../core/services/pago.service';
import { Pago, ESTADO_PAGO_ANULADO, ESTADO_PAGO_PENDIENTE, ESTADO_PAGO_APROBADO } from '../../../../../core/models/pago.model';

@Component({
  selector: 'app-pagos-list',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './pagos-list.component.html',
  styleUrl: './pagos-list.component.css'
})
export class PagosListComponent implements OnInit {
  pagos = signal<Pago[]>([]);

  filtro = signal('');
  filtroMetodo = signal('');
  filtroEstado = signal('');

  exportando = signal(false);
  errorExportacion = signal('');
  isLoading = signal(true);
  errorMessage = signal<string | null>(null);

  pagoAAnular = signal<Pago | null>(null);
  anulando = signal(false);

  pagoAConfirmar = signal<Pago | null>(null);
  confirmando = signal(false);

  // Opciones de los filtros: salen de los propios pagos cargados
  metodos = computed(() => this.valoresUnicos(this.pagos().map(p => p.metodoPago?.nombre)));
  estados = computed(() => this.valoresUnicos(this.pagos().map(p => p.estado)));

  pagosFiltrados = computed(() => {
    const termino = this.filtro().trim().toLowerCase();
    const metodo = this.filtroMetodo();
    const estado = this.filtroEstado();

    return this.pagos().filter(p => {
      const cliente = `${p.reserva?.usuario?.nombres ?? ''} ${p.reserva?.usuario?.apellidos ?? ''}`.toLowerCase();

      const coincideTexto =
        !termino ||
        (p.nroOperacion ?? '').toLowerCase().includes(termino) ||
        cliente.includes(termino) ||
        (p.reserva?.espacio?.nombre ?? '').toLowerCase().includes(termino) ||
        String(p.reserva?.idReserva ?? '').includes(termino.replace('#', ''));

      const coincideMetodo = !metodo || p.metodoPago?.nombre === metodo;
      const coincideEstado = !estado || p.estado === estado;

      return coincideTexto && coincideMetodo && coincideEstado;
    });
  });

  async descargarExcel(): Promise<void> {
    const resultados = this.pagosFiltrados();
    if (this.isLoading() || this.exportando() || !resultados.length) return;

    this.exportando.set(true);
    this.errorExportacion.set('');
    try {
      const aprobados = resultados.filter(pago => pago.estado === ESTADO_PAGO_APROBADO);
      await exportarExcel('Pagos', [
        { titulo: 'N.º operación', ancho: 22 },
        { titulo: 'N.º reserva', ancho: 14 },
        { titulo: 'Cliente', ancho: 32 },
        { titulo: 'Espacio', ancho: 28 },
        { titulo: 'Método', ancho: 22 },
        { titulo: 'Estado', ancho: 18 },
        { titulo: 'Fecha de pago', ancho: 22 },
        { titulo: 'Monto (S/)', ancho: 16, formato: '#,##0.00' }
      ], resultados.map(p => [
        p.nroOperacion ?? '',
        p.reserva?.idReserva ?? '',
        [p.reserva?.usuario?.nombres, p.reserva?.usuario?.apellidos].filter(Boolean).join(' '),
        p.reserva?.espacio?.nombre ?? '',
        p.metodoPago?.nombre ?? '',
        this.etiquetaEstado(p.estado),
        fechaReporte(p.fechaPago, 'dd/MM/yyyy HH:mm'),
        p.monto ?? ''
      ]), [
        ['Pagos incluidos', resultados.length],
        ['Pagos aprobados', aprobados.length],
        ['Total aprobado (S/)', aprobados.reduce((total, p) => total + (p.monto ?? 0), 0)]
      ]);
    } catch (error) {
      console.error('Error al exportar pagos:', error);
      this.errorExportacion.set('No se pudo generar el Excel. Intenta nuevamente.');
    } finally {
      this.exportando.set(false);
    }
  }

  constructor(private pagoService: PagoService) {}

  ngOnInit(): void {
    this.cargarPagos();
  }

  cargarPagos(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.pagoService.listar().subscribe({
      next: (pagos) => this.pagos.set(pagos),
      error: (err) => {
        console.error('Error al listar pagos:', err);
        this.errorMessage.set('No se pudo cargar la lista de pagos.');
        this.isLoading.set(false);
      },
      complete: () => this.isLoading.set(false)
    });
  }

  private valoresUnicos(valores: (string | undefined)[]): string[] {
    return [...new Set(valores.filter((v): v is string => !!v))].sort();
  }

  estaAnulado(pago: Pago): boolean {
    return pago.estado === ESTADO_PAGO_ANULADO;
  }

  etiquetaEstado(estado?: string): string {
    if (!estado) return '—';
    const texto = estado.replace(/_/g, ' ').toLowerCase();
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  claseEstado(estado?: string): string {
    switch (estado) {
      case ESTADO_PAGO_ANULADO: return 'badge-inactivo';
      case 'PENDIENTE': return 'badge-aviso';
      default: return '';
    }
  }

  esPendiente(pago: Pago): boolean {
    return pago.estado === ESTADO_PAGO_PENDIENTE;
  }

  pedirConfirmacionConfirmar(pago: Pago): void {
    this.pagoAConfirmar.set(pago);
  }

  cancelarConfirmar(): void {
    this.pagoAConfirmar.set(null);
  }

  confirmarPago(): void {
    const pago = this.pagoAConfirmar();
    if (!pago?.idPago) return;

    this.confirmando.set(true);

    // Idealmente el backend pasa también la reserva a CONFIRMADA en esta misma operación
    this.pagoService.confirmar(pago.idPago).subscribe({
      next: (actualizado) => {
        this.pagos.update(lista => lista.map(p => (p.idPago === actualizado.idPago ? actualizado : p)));
        this.pagoAConfirmar.set(null);
      },
      error: (err) => {
        console.error('Error al confirmar pago:', err);
        this.errorMessage.set('No se pudo confirmar el pago.');
        this.pagoAConfirmar.set(null);
        this.confirmando.set(false);
      },
      complete: () => this.confirmando.set(false)
    });
  }

  pedirConfirmacionAnular(pago: Pago): void {
    this.pagoAAnular.set(pago);
  }

  cancelarAnular(): void {
    this.pagoAAnular.set(null);
  }

  confirmarAnular(): void {
    const pago = this.pagoAAnular();
    if (!pago?.idPago) return;

    this.anulando.set(true);

    // Se reenvía el pago completo con el estado cambiado (el backend solo expone PUT genérico)
    this.pagoService.anular(pago.idPago).subscribe({
      next: (actualizado) => {
        this.pagos.update(lista => lista.map(p => (p.idPago === actualizado.idPago ? actualizado : p)));
        this.pagoAAnular.set(null);
      },
      error: (err) => {
        console.error('Error al anular pago:', err);
        this.errorMessage.set('No se pudo anular el pago.');
        this.pagoAAnular.set(null);
        this.anulando.set(false);
      },
      complete: () => this.anulando.set(false)
    });
  }
}
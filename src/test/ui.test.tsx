import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { AppStateProvider } from '../state/AppState';

function renderApp(hash = '') {
  window.location.hash = hash;
  return render(
    <AppStateProvider>
      <App />
    </AppStateProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
});

describe('Conversor (flujo principal)', () => {
  it('Nike hombre: tocar US 11.5 muestra EUR 45.5 y CM 29.5 al instante', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: '11.5' }));
    const card = await screen.findByRole('article', { name: /NIKE — HOMBRE/ });
    expect(within(card).getByText('45.5')).toBeInTheDocument();
    expect(within(card).getByText('29.5')).toBeInTheDocument();
    expect(within(card).getByText('Verificado')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Copiar/ })).toBeInTheDocument();
  });

  it('acepta «11,5» escrito con coma, sin botón calcular', async () => {
    renderApp();
    fireEvent.change(screen.getByLabelText('Escribir talla'), { target: { value: '11,5' } });
    const card = await screen.findByRole('article', { name: /NIKE — HOMBRE/ });
    expect(within(card).getByText('45.5')).toBeInTheDocument();
  });

  it('«EU 44» cambia el sistema a EUR automáticamente', async () => {
    renderApp();
    fireEvent.change(screen.getByLabelText('Escribir talla'), { target: { value: 'EU 44' } });
    const card = await screen.findByRole('article', { name: /NIKE — HOMBRE/ });
    expect(within(card).getByText('10')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'EUR' })).toHaveAttribute('aria-checked', 'true');
  });

  it('talla inexistente: «Sin equivalencia exacta» con alternativas', async () => {
    renderApp();
    fireEvent.change(screen.getByLabelText('Escribir talla'), { target: { value: '13.25' } });
    expect(await screen.findByText('Sin equivalencia exacta')).toBeInTheDocument();
    expect(screen.getByText(/alternativas, no equivalencias/)).toBeInTheDocument();
    expect(screen.getByText('Inferior')).toBeInTheDocument();
    expect(screen.getByText('Superior')).toBeInTheDocument();
  });

  it('texto no reconocido muestra ayuda', () => {
    renderApp();
    fireEvent.change(screen.getByLabelText('Escribir talla'), { target: { value: 'abc' } });
    expect(screen.getByText(/No reconozco esa talla/)).toBeInTheDocument();
  });

  it('recuerda la última marca elegida', () => {
    const { unmount } = renderApp();
    fireEvent.click(screen.getByRole('radio', { name: /ADIDAS/ }));
    unmount();
    renderApp();
    expect(screen.getByRole('radio', { name: /ADIDAS/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('PUMA Hombres no muestra US 12.5 ni 13 (rango hasta EUR 46)', () => {
    renderApp();
    fireEvent.click(screen.getByRole('radio', { name: /PUMA/ }));
    expect(screen.getByRole('button', { name: '12' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '12.5' })).toBeNull();
    expect(screen.queryByRole('button', { name: '13' })).toBeNull();
  });

  it('las tallas fuera del rango se pueden mostrar sin borrarlas', () => {
    renderApp();
    expect(screen.queryByRole('button', { name: '14' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /fuera de rango/ }));
    expect(screen.getByRole('button', { name: '14' })).toBeInTheDocument();
  });
});

describe('Otras pantallas', () => {
  it('Comparar: EUR 44 hombre muestra cada marca', async () => {
    renderApp('#/comparar?c=hombres&s=EUR&v=44');
    expect(await screen.findByRole('heading', { name: /EUR 44 · Hombres/ })).toBeInTheDocument();
    for (const b of ['NIKE', 'ADIDAS', 'PUMA', 'NEW BALANCE', 'JORDAN']) {
      expect(screen.getByRole('heading', { name: b })).toBeInTheDocument();
    }
    expect(screen.queryByRole('heading', { name: 'CONVERSE' })).toBeNull();
  });

  it('Guías: muestra tablas con fuente', async () => {
    renderApp('#/guias?b=puma&c=hombres');
    expect(await screen.findByText('Men\'s Shoes (internacional)')).toBeInTheDocument();
    expect(screen.getByText('Zapatillas de Hombre (Chile)')).toBeInTheDocument();
    expect(screen.getAllByText(/CHL \(Chile\)/).length).toBeGreaterThan(0);
  });

  it('Código: genera la búsqueda BOLD exacta', async () => {
    renderApp('#/codigo');
    const input = await screen.findByLabelText(/Código de estilo/);
    await act(async () => {
      fireEvent.change(input, { target: { value: 'CW2288-111' } });
    });
    const link = screen.getByRole('link', { name: /Buscar código en BOLD/ });
    expect(link).toHaveAttribute('href', 'https://www.bold.cl/search?q=nicw2288111');
  });

  it('Aprender: muestra una pregunta con opciones', async () => {
    renderApp('#/aprender');
    expect(await screen.findByText(/¿Cuál es la talla/)).toBeInTheDocument();
  });

  it('Ajustes: muestra instrucciones de instalación y rangos', async () => {
    renderApp('#/ajustes');
    expect(await screen.findByText('Instalar en el teléfono')).toBeInTheDocument();
    expect(screen.getByLabelText('Hombres mínimo')).toHaveValue('40');
  });
});

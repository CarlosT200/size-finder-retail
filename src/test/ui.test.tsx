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

describe('Regresiones: cambio de marca, categoría y sistema (conversor)', () => {
  it('CM etiqueta en Nike → New Balance: cambia a US, avisa y la cuadrícula no queda vacía', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('radio', { name: 'CM etiqueta' }));
    expect(screen.getByRole('radio', { name: 'CM etiqueta' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: /NEW BALANCE/ }));
    expect(screen.getByRole('radio', { name: 'US' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'CM etiqueta' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'CM pie' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText(/New Balance no publica CM etiqueta en hombres: se cambió a US/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '9' })).toBeInTheDocument();
  });

  it('cambiar de marca conserva la talla si el sistema sigue siendo compatible', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(await screen.findByRole('article', { name: /NIKE — HOMBRE/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /ADIDAS/ }));
    const card = await screen.findByRole('article', { name: /ADIDAS — HOMBRE/ });
    expect(within(card).getByText('42 2/3')).toBeInTheDocument();
  });

  it('cambiar de categoría limpia la talla anterior (US 9 adulto no se vuelve 9C)', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(await screen.findByRole('article', { name: /NIKE — HOMBRE/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Niños/ }));
    expect(screen.queryByRole('article', { name: /NIKE/ })).toBeNull();
    expect(screen.getByText(/Toca una talla o escríbela/)).toBeInTheDocument();
  });

  it('«12C» en Hombres avisa que es talla infantil y no muestra resultados', () => {
    renderApp();
    fireEvent.change(screen.getByLabelText('Escribir talla'), { target: { value: '12C' } });
    expect(screen.getByText(/es una talla infantil/)).toBeInTheDocument();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('PUMA US 9: una sola tarjeta con EUR (internacional) y CHL (Chile) separados', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('radio', { name: /PUMA/ }));
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    const cards = await screen.findAllByRole('article', { name: /PUMA — HOMBRE/ });
    expect(cards).toHaveLength(1);
    expect(screen.queryByText(/equivalencias oficiales/)).toBeNull();
    expect(within(cards[0]).getByText('42')).toBeInTheDocument();
    expect(within(cards[0]).getByText('40.5')).toBeInTheDocument();
    expect(within(cards[0]).getByText(/CHL es la escala chilena de PUMA: no es EUR/)).toBeInTheDocument();
  });

  it('la tarjeta muestra CM etiqueta y CM pie con títulos distintos', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: '11.5' }));
    const card = await screen.findByRole('article', { name: /NIKE — HOMBRE/ });
    expect(within(card).getByText('CM etiqueta')).toBeInTheDocument();
    expect(within(card).getByText('CM pie')).toBeInTheDocument();
    expect(within(card).getByText('28.3')).toBeInTheDocument();
  });

  it('una preferencia guardada con un sistema no publicado se corrige al abrir', () => {
    localStorage.setItem('sf:prefs:v1', JSON.stringify({ brand: 'new-balance', category: 'hombres', system: 'CM' }));
    renderApp();
    expect(screen.getByRole('radio', { name: 'US' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: '9' })).toBeInTheDocument();
  });
});

describe('Búsqueda universal', () => {
  it('acceso destacado desde la pantalla principal', () => {
    renderApp();
    expect(screen.getByRole('link', { name: /Búsqueda universal/ })).toHaveAttribute('href', expect.stringContaining('#/buscar'));
  });

  it('EUR 44: muestra todas las marcas al escribir, sin botón buscar', async () => {
    renderApp('#/buscar?c=hombres&s=EUR');
    const input = await screen.findByLabelText(/buscar en todas las marcas/);
    fireEvent.change(input, { target: { value: '44' } });
    for (const b of ['NIKE', 'ADIDAS', 'PUMA', 'NEW BALANCE', 'JORDAN']) {
      expect(screen.getByRole('heading', { name: b })).toBeInTheDocument();
    }
    expect(screen.getByText(/5\/5 marcas con equivalencia exacta/)).toBeInTheDocument();
  });

  it('borrar el campo o escribir algo inválido elimina los resultados anteriores', async () => {
    renderApp('#/buscar?c=hombres&s=EUR');
    const input = await screen.findByLabelText(/buscar en todas las marcas/);
    fireEvent.change(input, { target: { value: '44' } });
    expect(screen.getByRole('heading', { name: 'NIKE' })).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.queryByRole('heading', { name: 'NIKE' })).toBeNull();
    fireEvent.change(input, { target: { value: '44' } });
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(screen.queryByRole('heading', { name: 'NIKE' })).toBeNull();
    expect(screen.getByText(/No reconozco esa talla/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '42,5' } });
    expect(screen.queryByText(/No reconozco esa talla/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'NIKE' })).toBeInTheDocument();
  });

  it('el parámetro explícito de US hombre gana a la preferencia guardada (US mujer)', async () => {
    localStorage.setItem('sf:prefs:v1', JSON.stringify({ usGender: 'women' }));
    renderApp('#/buscar?c=unisex&s=US&g=men&v=9');
    expect(await screen.findByRole('radio', { name: 'US hombre' })).toHaveAttribute('aria-checked', 'true');
  });

  it('CM etiqueta 29: New Balance indica que no publica CM etiqueta', async () => {
    renderApp('#/buscar?c=hombres&s=CM&v=29');
    const nb = await screen.findByRole('article', { name: /Resultado New Balance/ });
    expect(within(nb).getByText(/New Balance no publica CM etiqueta/)).toBeInTheDocument();
    const nike = screen.getByRole('article', { name: /Resultado Nike/ });
    expect(within(nike).getByText('11')).toBeInTheDocument();
  });

  it('US 12 Hombres: adidas y New Balance quedan fuera del rango (EUR > 46) y se pueden ver igual', async () => {
    renderApp('#/buscar?c=hombres&s=US&v=12');
    const adidas = await screen.findByRole('article', { name: /Resultado adidas/ });
    expect(within(adidas).getByText('Fuera de rango')).toBeInTheDocument();
    expect(within(adidas).queryByText('46 2/3')).toBeNull();
    fireEvent.click(within(adidas).getByRole('button', { name: 'Ver igual' }));
    expect(within(adidas).getByText('46 2/3')).toBeInTheDocument();
    const nike = screen.getByRole('article', { name: /Resultado Nike/ });
    expect(within(nike).getByText('Exacta')).toBeInTheDocument();
    expect(screen.getByText(/3\/5 marcas con equivalencia exacta/)).toHaveTextContent('2 fuera de rango');
  });

  it('cambiar de categoría limpia la búsqueda', async () => {
    renderApp('#/buscar?c=hombres&s=US&v=9');
    expect(await screen.findByRole('heading', { name: 'NIKE' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Niños/ }));
    expect(screen.queryByRole('heading', { name: 'NIKE' })).toBeNull();
  });

  it('US 12C en Niños: solo tallas infantiles', async () => {
    renderApp('#/buscar?c=ninos&s=US');
    const input = await screen.findByLabelText(/buscar en todas las marcas/);
    fireEvent.change(input, { target: { value: '12C' } });
    const nike = screen.getByRole('article', { name: /Resultado Nike/ });
    expect(within(nike).getByText('12C')).toBeInTheDocument();
  });

  it('filtro por una marca', async () => {
    renderApp('#/buscar?c=hombres&s=US&v=9&b=puma');
    expect(await screen.findByRole('heading', { name: 'PUMA' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'NIKE' })).toBeNull();
  });
});

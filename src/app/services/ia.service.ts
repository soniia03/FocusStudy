import { Injectable } from '@angular/core';
import { modeloEstudio, modeloIA } from './firebase';

@Injectable({ providedIn: 'root' })
export class IaService {
  /** Envía un solo PDF, foto o Word y devuelve el JSON de la respuesta. */
  desdeArchivo<T>(archivo: File, prompt: string): Promise<T> {
    return this.desdeArchivos<T>([archivo], prompt);
  }

  /** Envía varios documentos a la vez. El Word se convierte antes a texto. */
  async desdeArchivos<T>(archivos: File[], prompt: string): Promise<T> {
    const partes: unknown[] = [prompt];

    for (const archivo of archivos) {
      const nombre = archivo.name.toLowerCase();
      if (nombre.endsWith('.docx')) {
        // @ts-ignore mammoth no trae tipos para la versión de navegador
        const mammoth = await import('mammoth/mammoth.browser');
        const { value } = await (mammoth.default ?? mammoth).extractRawText({
          arrayBuffer: await archivo.arrayBuffer(),
        });
        if (!value.trim()) throw new Error(`No he encontrado texto en «${archivo.name}».`);
        partes.push(`Texto del documento «${archivo.name}»:\n${value}`);
      } else {
        const mimeType = nombre.endsWith('.pdf') ? 'application/pdf' : archivo.type;
        if (!mimeType.startsWith('image/') && mimeType !== 'application/pdf') {
          throw new Error(`«${archivo.name}» no vale. Usa un PDF, una foto o un Word .docx.`);
        }
        const data = await this.aBase64(archivo);
        partes.push({ type: 'inlineData', inlineData: { mimeType, data } });
      }
    }

    let t: string;
    try {
      const r = await this.conReintentos(() =>
        modeloEstudio.generateContent(partes as Parameters<typeof modeloEstudio.generateContent>[0]),
      );
      t = r.response.text();
    } catch (e) {
      console.error('IA', e);
      throw new Error(this.mensajeError(e));
    }

    try {
      // Se queda solo con el JSON, aunque la IA añada texto alrededor
      return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) as T;
    } catch {
      throw new Error('La IA ha respondido mal. Vuelve a pulsar el botón.');
    }
  }

  /** Si la IA está saturada, espera y lo vuelve a intentar hasta 3 veces más. */
  private async conReintentos<T>(pedir: () => Promise<T>): Promise<T> {
    for (let intento = 0; ; intento++) {
      try {
        return await pedir();
      } catch (e) {
        if (!this.estaSaturada(e) || intento === 3) throw e;
        await new Promise((ok) => setTimeout(ok, 5000 * 2 ** intento)); // 5, 10 y 20 segundos
      }
    }
  }

  private estaSaturada(e: unknown): boolean {
    return /overloaded|\b503\b/i.test(String(e));
  }

  /** Convierte el error técnico en un texto que entienda cualquiera. */
  private mensajeError(e: unknown): string {
    const texto = String(e);
    if (this.estaSaturada(e)) return 'La IA está saturada ahora mismo. Prueba dentro de unos minutos.';
    if (/quota|\b429\b/i.test(texto)) {
      // Google indica en el error si el límite es diario o de unos pocos minutos.
      if (/per ?day|daily/i.test(texto))
        return 'Por hoy ya se han gastado todos los usos de la IA. Vuelve a probar mañana.';
      return 'Has hecho muchas peticiones seguidas a la IA. Espera un minuto y vuelve a probar; si sigue igual, por hoy ya se han gastado: prueba mañana.';
    }
    if (/app ?check|\b401\b|\b403\b/i.test(texto))
      return 'No se ha podido verificar la app. Recarga la página y vuelve a probar.';
    if (/timeout/i.test(texto)) return 'La IA ha tardado demasiado. Prueba con menos documentos o con uno más corto.';
    if (/failed to fetch|network|load failed/i.test(texto))
      return 'No hay conexión. Revisa internet y vuelve a probar.';
    return 'No se ha podido preparar el estudio. Vuelve a intentarlo.';
  }

  private aBase64(archivo: File): Promise<string> {
    return new Promise<string>((ok, mal) => {
      const lector = new FileReader();
      lector.onload = () => ok(String(lector.result).split(',')[1]);
      lector.onerror = () => mal(lector.error);
      lector.readAsDataURL(archivo);
    });
  }

  /** Pide un texto corto a la IA. Si falla, devuelve el texto de respaldo. */
  async texto(prompt: string, respaldo: string): Promise<string> {
    try {
      const r = await modeloIA.generateContent(prompt);
      const t = r.response.text().trim();
      return t || respaldo;
    } catch (e) {
      console.error('IA', e);
      return respaldo;
    }
  }
}

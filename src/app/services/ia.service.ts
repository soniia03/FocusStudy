import { Injectable } from '@angular/core';
import { modeloIA } from './firebase';

@Injectable({ providedIn: 'root' })
export class IaService {
  /**
   * Envía un PDF, una foto o un Word (.docx) con unas instrucciones y devuelve el JSON de la respuesta.
   * El Word se convierte antes a texto en el navegador.
   */
  async desdeArchivo<T>(archivo: File, prompt: string): Promise<T> {
    const nombre = archivo.name.toLowerCase();
    let partes: unknown[];

    if (nombre.endsWith('.docx')) {
      // @ts-ignore mammoth no trae tipos para la versión de navegador
      const mammoth = await import('mammoth/mammoth.browser');
      const { value } = await (mammoth.default ?? mammoth).extractRawText({ arrayBuffer: await archivo.arrayBuffer() });
      if (!value.trim()) throw new Error('No he encontrado texto en el Word.');
      partes = [`${prompt}\n\nTexto del documento:\n${value}`];
    } else {
      const mimeType = nombre.endsWith('.pdf') ? 'application/pdf' : archivo.type;
      if (!mimeType.startsWith('image/') && mimeType !== 'application/pdf') {
        throw new Error('Usa un PDF, una foto o un Word .docx (si es .doc antiguo, guárdalo como .docx o PDF).');
      }
      const data = await this.aBase64(archivo);
      partes = [prompt, { type: 'inlineData', inlineData: { mimeType, data } }];
    }

    const r = await modeloIA.generateContent(partes as Parameters<typeof modeloIA.generateContent>[0]);
    const t = r.response.text();
    // Se queda solo con el JSON, aunque la IA añada texto alrededor
    return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) as T;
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

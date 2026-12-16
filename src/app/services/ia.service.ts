import { Injectable } from '@angular/core';
import { modeloIA } from './firebase';

@Injectable({ providedIn: 'root' })
export class IaService {
  /** Envía un PDF y unas instrucciones, y devuelve el JSON de la respuesta. */
  async desdePdf<T>(pdf: File, prompt: string): Promise<T> {
    const data = await new Promise<string>((ok, mal) => {
      const lector = new FileReader();
      lector.onload = () => ok(String(lector.result).split(',')[1]);
      lector.onerror = () => mal(lector.error);
      lector.readAsDataURL(pdf);
    });
    const r = await modeloIA.generateContent([
      prompt,
      { type: 'inlineData', inlineData: { mimeType: 'application/pdf', data } },
    ]);
    const t = r.response.text();
    // Se queda solo con el JSON, aunque la IA añada texto alrededor
    return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) as T;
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

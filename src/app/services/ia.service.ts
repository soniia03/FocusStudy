import { Injectable } from '@angular/core';
import { modeloIA } from './firebase';

@Injectable({ providedIn: 'root' })
export class IaService {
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

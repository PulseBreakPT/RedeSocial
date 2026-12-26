export interface Package { name: string; version: string; licence: string; by: string[]; text: number; url: string; /** Chega ao navegador; os outros só correm no servidor. */ site: boolean }
export function licences(): { texts: string[]; list: Package[] };
